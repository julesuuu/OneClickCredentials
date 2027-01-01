import { describe, expect, it } from "vitest";
import { assertDemoTarget, databaseConfig, migrationUrl } from "./database-config";

const production = {
  VERCEL_ENV: "production",
  PG_DATABASE_URL: "postgres://app:secret@pooled.db.prisma.io:5432/postgres?sslmode=require",
  DIRECT_URL: "postgres://app:secret@db.prisma.io:5432/postgres?sslmode=require",
};
const testing = {
  VERCEL_ENV: "preview",
  PG_DATABASE_URL:
    "postgresql://app:test@ep-test-pooler.us-east-1.aws.neon.tech/occ?channel_binding=require",
  DIRECT_URL: "postgresql://admin:test@ep-test.us-east-1.aws.neon.tech/occ?sslmode=require",
};
const local = "postgresql://occ@localhost:5432/postgres?host=%2Ftmp%2Focc";

describe("runtime database", () => {
  it.each([production.PG_DATABASE_URL, production.DIRECT_URL])(
    "uses Prisma Postgres pooling in production",
    (PG_DATABASE_URL) => {
      expect(databaseConfig({ ...production, PG_DATABASE_URL }).pool).toMatchObject({
        connectionString: production.PG_DATABASE_URL.replace("require", "verify-full"),
        max: 4,
        connectionTimeoutMillis: 5000,
        idleTimeoutMillis: 5000,
      });
    },
  );

  it.each(["preview", "development", undefined])(
    "uses a Neon pooler for hosted testing (%s)",
    (VERCEL_ENV) => {
      const { pool } = databaseConfig({ ...testing, VERCEL_ENV });
      expect(pool.connectionString).toBe(`${testing.PG_DATABASE_URL}&sslmode=verify-full`);
      expect(pool.enableChannelBinding).toBe(true);
    },
  );

  it("preserves the disposable Postgres socket and accepts existing postgres mode", () => {
    const { pool } = databaseConfig({ DATABASE_MODE: "postgres", PG_DATABASE_URL: local });
    expect(pool.connectionString).toBe(local);
  });

  it("keeps local Docker service names available with TLS outside of Vercel", () => {
    const url = "postgresql://occ:secret@occ-db:5432/postgres";
    const env = { PG_DATABASE_URL: url, DIRECT_URL: url };
    expect(databaseConfig(env).pool.connectionString).toBe(`${url}?sslmode=verify-full`);
    expect(migrationUrl(env)).toBe(`${url}?sslmode=require&sslaccept=strict`);
    expect(() => databaseConfig({ ...env, VERCEL_ENV: "preview" })).toThrow(/PG_DATABASE_URL/);
    expect(() => databaseConfig({ ...env, DATABASE_TARGET: "production" })).toThrow(/PG_DATABASE_URL/);
  });

  it("blocks demo data on production, including a production migration workstation", () => {
    expect(() => assertDemoTarget(production)).toThrow(/production/);
    expect(() => assertDemoTarget({ DATABASE_TARGET: "production" })).toThrow(/production/);
    expect(() => assertDemoTarget(testing)).not.toThrow();
  });

  it.each([
    { ...production, VERCEL_ENV: "preview" },
    { ...production, VERCEL_ENV: undefined },
    { ...testing, VERCEL_ENV: "production" },
    { ...testing, VERCEL_ENV: "staging" },
    { ...testing, DATABASE_TARGET: "production" },
    { ...testing, DATABASE_TARGET: "typo" },
    { ...testing, PG_DATABASE_URL: testing.DIRECT_URL },
    { ...testing, PG_DATABASE_URL: local },
    { ...production, PG_DATABASE_URL: local },
    { ...production, DATABASE_MODE: "accelerate" },
    { ...production, DATABASE_MODE: "typo" },
  ])("rejects a conflicting or unsupported target (case %#)", (env) => {
    expect(() => databaseConfig(env)).toThrow(/DATABASE/);
  });

  it("never selects a CLI or legacy URL when the runtime secret is missing", () => {
    const env = { DIRECT_URL: production.DIRECT_URL, DATABASE_URL: production.PG_DATABASE_URL };
    expect(() => databaseConfig(env)).toThrow(/PG_DATABASE_URL/);
  });

  it.each([
    "invalid-secret",
    "prisma+postgres://accelerate.prisma-data.net/?api_key=secret",
    production.DIRECT_URL.replace("db.prisma.io", "db.prisma.io.example.org"),
    production.DIRECT_URL.replace("require", "disable"),
    `${production.DIRECT_URL}&sslmode=disable`,
    `${production.DIRECT_URL}&host=other.example.org`,
    `${production.DIRECT_URL}&user=other`,
  ])("rejects invalid URLs without disclosing credentials (case %#)", (PG_DATABASE_URL) => {
    expect(() => databaseConfig({ ...production, PG_DATABASE_URL })).toThrow(
      /^Invalid PG_DATABASE_URL\.$/,
    );
  });
});

describe("Prisma CLI", () => {
  it("leaves the datasource unset for generation, even with a legacy URL", () => {
    const env = { PG_DATABASE_URL: testing.PG_DATABASE_URL, DATABASE_URL: production.DIRECT_URL };
    expect(migrationUrl(env)).toBeUndefined();
    expect(migrationUrl({})).toBeUndefined();
  });

  it("uses matching direct endpoints, allowing a separate Neon migration role", () => {
    expect(migrationUrl(testing)).toBe(`${testing.DIRECT_URL}&sslaccept=strict`);
    expect(migrationUrl({ ...production, VERCEL_ENV: undefined, DATABASE_TARGET: "production" }))
      .toBe(`${production.DIRECT_URL}&sslaccept=strict`);
    expect(migrationUrl({ PG_DATABASE_URL: local, DIRECT_URL: local })).toBe(local);
  });

  it.each([
    { ...production, DIRECT_URL: production.PG_DATABASE_URL },
    { ...production, DIRECT_URL: production.DIRECT_URL.replace("app:", "other:") },
    { ...production, DIRECT_URL: production.DIRECT_URL.replace("secret", "other") },
    { ...testing, DIRECT_URL: production.DIRECT_URL },
    { ...testing, DIRECT_URL: testing.PG_DATABASE_URL },
    { ...testing, DIRECT_URL: testing.DIRECT_URL.replace("ep-test", "ep-other") },
    { ...testing, DIRECT_URL: testing.DIRECT_URL.replace("/occ", "/other") },
    { ...testing, DIRECT_URL: `${testing.DIRECT_URL}&host=example.com` },
    { ...testing, DIRECT_URL: testing.DIRECT_URL.replace("require", "disable") },
    { ...testing, DIRECT_URL: `${testing.DIRECT_URL}&sslaccept=accept_invalid_certs` },
    { ...testing, DIRECT_URL: testing.DIRECT_URL.replace(".tech/", ".tech:6543/") },
    { PG_DATABASE_URL: local, DIRECT_URL: local.replace("tmp", "var") },
  ])("rejects a pooled or mismatched direct connection (case %#)", (env) => {
    expect(() => migrationUrl(env)).toThrow(/DIRECT_URL/);
  });
});
