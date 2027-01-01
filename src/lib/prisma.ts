import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";
import { databaseConfig } from "./database-config";
import { PostgresAdapter } from "./postgres-adapter";

function createClient() {
  const config = databaseConfig();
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
