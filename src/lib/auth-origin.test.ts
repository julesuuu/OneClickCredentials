import { betterAuth } from "better-auth";
import { describe, expect, it } from "vitest";
import { authOrigins } from "@/lib/auth-origin";

const preview = {
  VERCEL_ENV: "preview",
  VERCEL_URL: "occ-deployment.vercel.app",
  VERCEL_BRANCH_URL: "occ-branch.vercel.app",
  BETTER_AUTH_URL: "https://oneclickapp.online",
};

describe("authentication origins", () => {
  it("accepts the testing domain only on its dedicated preview branch", async () => {
    const origin = "https://testing.oneclickapp.online";
    const env = { ...preview, BETTER_AUTH_URL: origin, VERCEL_GIT_COMMIT_REF: "testing" };
    const config = authOrigins(env);
    const ctx = await betterAuth({
      ...config,
      secret: "test-only-preview-secret-for-origin-validation",
    }).$context;
    expect(config.baseURL).toMatchObject({ fallback: origin });
    expect(ctx.isTrustedOrigin(origin)).toBe(true);
    expect(ctx.isTrustedOrigin("http://testing.oneclickapp.online")).toBe(false);
    expect(ctx.isTrustedOrigin("https://oneclickapp.online")).toBe(false);
    expect(authOrigins({ ...env, VERCEL_GIT_COMMIT_REF: "other" }).baseURL)
      .toMatchObject({ allowedHosts: [preview.VERCEL_URL, preview.VERCEL_BRANCH_URL] });
  });

  it("limits preview trust to its two HTTPS hosts", async () => {
    const auth = betterAuth({
      ...authOrigins(preview),
      secret: "test-only-preview-secret-for-origin-validation",
    });
    const ctx = await auth.$context;
    for (const host of [preview.VERCEL_URL, preview.VERCEL_BRANCH_URL]) {
      expect(ctx.isTrustedOrigin(`https://${host}`)).toBe(true);
      expect(ctx.isTrustedOrigin(`http://${host}`)).toBe(false);
    }
    expect(ctx.isTrustedOrigin("https://other.vercel.app")).toBe(false);
    expect(ctx.isTrustedOrigin(preview.BETTER_AUTH_URL)).toBe(false);
    expect(ctx.isTrustedOrigin("http://localhost:3000")).toBe(false);
  });

  it("uses the deployment for server calls when there is no branch alias", () => {
    expect(authOrigins({ ...preview, VERCEL_BRANCH_URL: undefined }).baseURL).toEqual({
      allowedHosts: [preview.VERCEL_URL],
      protocol: "https",
      fallback: `https://${preview.VERCEL_URL}`,
    });
  });

  it.each([undefined, "*.vercel.app", "example.com/path"])(
    "refuses an invalid preview host: %s",
    (VERCEL_URL) => {
      expect(() => authOrigins({ ...preview, VERCEL_URL })).toThrow();
    },
  );

  it.each(["production", "development", undefined])("preserves %s configuration", (VERCEL_ENV) => {
    const config = authOrigins({ ...preview, VERCEL_ENV });
    expect(config.baseURL).toBe(preview.BETTER_AUTH_URL);
    expect(config.trustedOrigins).not.toContain(`https://${preview.VERCEL_URL}`);
  });
});
