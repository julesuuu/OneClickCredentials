import { expect, it } from "vitest";
import { databaseConfig } from "./database-config";

const env = {
  DATABASE_URL: "prisma+postgres://accelerate.prisma-data.net/?api_key=test",
  PG_DATABASE_URL: "postgres://user:secret@db.prisma.io:5432/example?sslmode=require",
};

it("uses only the Neon integration pool on the testing preview", () => {
  const testing = {
    ...env,
    VERCEL_ENV: "preview",
    VERCEL_GIT_COMMIT_REF: "testing",
    DATABASE_MODE: "postgres",
    DATABASE_URL: "postgresql://user:secret@ep-test-pooler.example.neon.tech/neondb?sslmode=require",
  };
  expect(databaseConfig(testing)).toMatchObject({
    pool: { connectionString: testing.DATABASE_URL.replace("require", "verify-full") },
  });
  expect(() => databaseConfig({ ...testing, DATABASE_URL: undefined })).toThrow(/Neon/);
  expect(() => databaseConfig({ ...testing, DATABASE_URL: env.PG_DATABASE_URL })).toThrow(/Neon/);
  expect(databaseConfig({ ...testing, VERCEL_ENV: "production" })).toMatchObject({
    pool: { connectionString: expect.stringContaining("pooled.db.prisma.io") },
  });
});

it("keeps Accelerate as the default and explicit rollback mode", () => {
  for (const DATABASE_MODE of [undefined, "accelerate"]) {
    expect(databaseConfig({ ...env, DATABASE_MODE })).toEqual({
      mode: "accelerate",
      url: env.DATABASE_URL,
    });
  }
});

it("selects a bounded TLS-verified pool only when requested", () => {
  const config = databaseConfig({ ...env, DATABASE_MODE: "postgres" });
  expect(config).toMatchObject({
    mode: "postgres",
    pool: {
      connectionString: "postgres://user:secret@pooled.db.prisma.io:5432/example?sslmode=verify-full",
      max: 4,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 5000,
    },
  });
});

it.each(["pooled.db.prisma.io", "db.prisma.io.example.org", "db.example.org"])(
  "preserves the configured host %s",
  (host) => {
    const config = databaseConfig({
      DATABASE_MODE: "postgres",
      PG_DATABASE_URL: env.PG_DATABASE_URL.replace("db.prisma.io", host),
    });
    expect(config.mode === "postgres" && new URL(config.pool.connectionString).hostname).toBe(host);
  },
);

it("rejects unknown modes and never silently changes connections", () => {
  expect(() => databaseConfig({ ...env, DATABASE_MODE: "pg" })).toThrow(/DATABASE_MODE/);
  expect(() => databaseConfig({ DATABASE_MODE: "postgres", DATABASE_URL: env.DATABASE_URL }))
    .toThrow(/PG_DATABASE_URL/);
  expect(() => databaseConfig({ PG_DATABASE_URL: env.PG_DATABASE_URL })).toThrow(/DATABASE_URL/);
});

it.each(["invalid-secret", env.DATABASE_URL, "postgres://user:secret@db.test/db?sslmode=disable"])(
  "rejects invalid or insecure PostgreSQL URLs without echoing credentials",
  (PG_DATABASE_URL) => {
    expect(() => databaseConfig({ DATABASE_MODE: "postgres", PG_DATABASE_URL }))
      .toThrow(/^Invalid PG_DATABASE_URL\.$/);
  },
);
