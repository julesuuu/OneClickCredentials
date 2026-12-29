import { withAccelerate } from "@prisma/extension-accelerate";
import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";
import { databaseConfig } from "./database-config";
import { PostgresAdapter } from "./postgres-adapter";

function createClient() {
  const config = databaseConfig({
    VERCEL_ENV: process.env.VERCEL_ENV,
    VERCEL_GIT_COMMIT_REF: process.env.VERCEL_GIT_COMMIT_REF,
    DATABASE_MODE: process.env.DATABASE_MODE,
    DATABASE_URL: process.env.DATABASE_URL,
    PG_DATABASE_URL: process.env.PG_DATABASE_URL,
  });
  if (config.mode === "accelerate") {
    const client = new PrismaClient({ accelerateUrl: config.url }).$extends(withAccelerate());
    // Accelerate adds cache-aware overloads incompatible with a union of delegates.
    // Only expose the generated query and transaction API shared by both drivers.
    return client as unknown as Omit<PrismaClient, "$on" | "$extends">;
  }

  const pool = new Pool(config.pool);
  if (process.env.VERCEL === "1") attachDatabasePool(pool);
  const adapter = new PostgresAdapter(pool, { disposeExternalPool: true });
  return new PrismaClient({ adapter });
}

const globalForPrisma = global as unknown as {
  prisma?: ReturnType<typeof createClient>;
};

const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
