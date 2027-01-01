export const DATABASE_CONNECTION_TIMEOUT_MS = 5_000;
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

interface DatabaseEnv {
  VERCEL_ENV?: string;
  DATABASE_TARGET?: string;
  DATABASE_MODE?: string;
  PG_DATABASE_URL?: string;
  DIRECT_URL?: string;
}

function runtimeEnv(): DatabaseEnv {
  return {
    VERCEL_ENV: process.env.VERCEL_ENV,
    DATABASE_TARGET: process.env.DATABASE_TARGET,
    DATABASE_MODE: process.env.DATABASE_MODE,
    PG_DATABASE_URL: process.env.PG_DATABASE_URL,
  };
}

function productionTarget(env: DatabaseEnv) {
  if (env.DATABASE_MODE !== undefined && env.DATABASE_MODE !== "postgres") {
    throw new Error("Remove DATABASE_MODE and configure PG_DATABASE_URL.");
  }
  const target = env.DATABASE_TARGET;
  if (target !== undefined && target !== "production" && target !== "testing") {
    throw new Error("DATABASE_TARGET must be production or testing.");
  }
  // A local build and a Vercel preview both use NODE_ENV=production.
  if (env.VERCEL_ENV === undefined) return target === "production";
  if (!["production", "preview", "development"].includes(env.VERCEL_ENV)) {
    throw new Error("Unknown VERCEL_ENV for DATABASE_TARGET.");
  }
  const production = env.VERCEL_ENV === "production";
  if (target && (target === "production") !== production) {
    throw new Error("DATABASE_TARGET conflicts with VERCEL_ENV.");
  }
  return production;
}

export function assertDemoTarget(env = runtimeEnv()) {
  if (productionTarget(env)) {
    throw new Error("Demo data is disabled on the production database.");
  }
}

function postgresUrl(env: DatabaseEnv, key: "PG_DATABASE_URL" | "DIRECT_URL") {
  const value = env[key];
  const url = value && URL.canParse(value) ? new URL(value) : null;
  const invalid = new Error(`Invalid ${key}.`);
  if (
    !url || !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname || url.pathname.length < 2 || url.hash
  ) {
    throw invalid;
  }
  const loopback = LOOPBACK_HOSTS.has(url.hostname);
  const params = url.searchParams;
  // pg accepts connection overrides in the query string. Only the isolated
  // Unix socket used by the database suite needs a host parameter.
  for (const [name, value] of params) {
    if (params.getAll(name).length !== 1) throw invalid;
    if (loopback && name === "host" && value.startsWith("/")) continue;
    if (name === "schema" && value === "public") continue;
    if (key === "DIRECT_URL" && name === "sslaccept" && value === "strict") continue;
    if (!["sslmode", "channel_binding", "connect_timeout", "application_name"].includes(name)) {
      throw invalid;
    }
  }
  if (!loopback) {
    const ssl = params.get("sslmode");
    if (ssl !== null && ssl !== "require" && ssl !== "verify-full") throw invalid;
    if (!url.username || !url.password) throw invalid;
    if (key === "PG_DATABASE_URL") {
      params.set("sslmode", "verify-full");
    } else {
      // Prisma's schema engine uses sslaccept for certificate validation.
      params.set("sslmode", "require");
      params.set("sslaccept", "strict");
    }
  }
  return url;
}

function runtimeConnection(env: DatabaseEnv) {
  const production = productionTarget(env);
  const url = postgresUrl(env, "PG_DATABASE_URL");
  if (production) {
    if (url.hostname === "db.prisma.io") url.hostname = "pooled.db.prisma.io";
    if (url.hostname !== "pooled.db.prisma.io") throw new Error("Invalid PG_DATABASE_URL.");
    return { url, directHost: "db.prisma.io", provider: "prisma" };
  }
  if (/^ep-[a-z0-9-]+-pooler\.[a-z0-9.-]+\.neon\.tech$/.test(url.hostname)) {
    return { url, directHost: url.hostname.replace("-pooler.", "."), provider: "neon" };
  }
  // A local container can address PostgreSQL by service name. Unlike
  // loopback connections, these still go through the TLS checks above.
  const serviceName = /^[a-z][a-z0-9-]*$/i.test(url.hostname);
  if (!env.VERCEL_ENV && (LOOPBACK_HOSTS.has(url.hostname) || serviceName)) {
    return { url, directHost: url.hostname, provider: "local" };
  }
  throw new Error("Invalid PG_DATABASE_URL. Use a Neon pooler or local PostgreSQL for testing.");
}

export function databaseConfig(env = runtimeEnv()) {
  const { url, provider } = runtimeConnection(env);
  return {
    pool: {
      connectionString: url.href,
      enableChannelBinding: provider === "neon",
      max: 4,
      connectionTimeoutMillis: DATABASE_CONNECTION_TIMEOUT_MS,
      idleTimeoutMillis: 5000,
    },
  } as const;
}

export function migrationUrl(
  env: DatabaseEnv = { ...runtimeEnv(), DIRECT_URL: process.env.DIRECT_URL },
): string | undefined {
  // Prisma generate works without a datasource. Database commands require one.
  if (!env.DIRECT_URL) return undefined;
  const { url, directHost, provider } = runtimeConnection(env);
  const direct = postgresUrl(env, "DIRECT_URL");
  // Prisma Postgres uses shared hosts. The console issues a matching pair
  // of credentials. Neon identifies the compute in the hostname instead.
  if (
    direct.hostname !== directHost ||
    (direct.port || "5432") !== (url.port || "5432") ||
    direct.pathname !== url.pathname ||
    direct.searchParams.get("host") !== url.searchParams.get("host") ||
    (provider === "prisma" && (direct.username !== url.username || direct.password !== url.password))
  ) {
    throw new Error("DIRECT_URL must match the database in PG_DATABASE_URL and bypass the pooler.");
  }
  return direct.href;
}
