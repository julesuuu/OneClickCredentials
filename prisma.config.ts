import { config } from "dotenv";
import { defineConfig } from "prisma/config";
import { migrationUrl } from "./src/lib/database-config";

// Never complete a partially configured job with credentials from another environment.
const databaseKeys = [
  "VERCEL_ENV", "DATABASE_TARGET", "PG_DATABASE_URL", "DIRECT_URL", "DATABASE_URL",
];
if (!databaseKeys.some((key) => process.env[key] !== undefined)) {
  config({ path: ".env.local", quiet: true });
}

const url = migrationUrl();

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: url ? { url } : undefined,
});
