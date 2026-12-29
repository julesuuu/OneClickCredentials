import { isTestingPreview, neonUrl, type PreviewEnvironment } from "./testing-preview";

export const DATABASE_CONNECTION_TIMEOUT_MS = 5_000;

interface DatabaseEnv extends PreviewEnvironment {
  DATABASE_MODE?: string;
  DATABASE_URL?: string;
  PG_DATABASE_URL?: string;
}

export function databaseConfig(env: DatabaseEnv) {
  const testing = isTestingPreview(env);
  const mode = testing ? "postgres" : env.DATABASE_MODE ?? "accelerate";
  if (mode === "accelerate") {
    if (!env.DATABASE_URL || !/^prisma(?:\+postgres)?:\/\//.test(env.DATABASE_URL)) {
      throw new Error("Accelerate requires a Prisma DATABASE_URL.");
    }
    return { mode, url: env.DATABASE_URL } as const;
  }
  if (mode !== "postgres") {
    throw new Error("DATABASE_MODE must be accelerate or postgres.");
  }

  const value = testing ? neonUrl(env.DATABASE_URL, true) : env.PG_DATABASE_URL;
  const url = value && URL.canParse(value) ? new URL(value) : null;
  if (!url || !["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname) {
    throw new Error("Invalid PG_DATABASE_URL.");
  }
  // Prisma's direct and pooled endpoints share credentials. Keep CLI URLs
  // separate so migrations still use their direct connection.
  if (url.hostname === "db.prisma.io") url.hostname = "pooled.db.prisma.io";
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (!local) {
    const ssl = url.searchParams.get("sslmode");
    if (ssl !== null && ssl !== "require" && ssl !== "verify-full") {
      throw new Error("Invalid PG_DATABASE_URL.");
    }
    url.searchParams.set("sslmode", "verify-full");
  }
  return {
    mode,
    pool: {
      connectionString: url.href,
      max: 4,
      connectionTimeoutMillis: DATABASE_CONNECTION_TIMEOUT_MS,
      idleTimeoutMillis: 5000,
    },
  } as const;
}
