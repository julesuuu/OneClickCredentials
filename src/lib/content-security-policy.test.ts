import { expect, it, vi } from "vitest";
import nextConfig from "../../next.config";
import { contentSecurityPolicy } from "./content-security-policy";

it("applies the production policy to every route alongside existing protections", async () => {
  const routes = await nextConfig.headers!();
  expect(routes).toContainEqual(
    expect.objectContaining({
      source: "/:path*",
      headers: expect.arrayContaining([
        { key: "Content-Security-Policy", value: contentSecurityPolicy(false) },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ]),
    }),
  );
});

function directives(development = false) {
  return Object.fromEntries(
    contentSecurityPolicy(development)
      .split("; ")
      .map((directive) => {
        const [name, ...sources] = directive.split(" ");
        return [name, sources];
      }),
  );
}

it("blocks external scripts, event handlers, plugins, framing and base URL changes", () => {
  const policy = directives();
  expect(policy["default-src"]).toEqual(["'self'"]);
  expect(policy["script-src"]).toEqual(["'self'", "'unsafe-inline'"]);
  for (const name of [
    "script-src-attr",
    "frame-src",
    "frame-ancestors",
    "base-uri",
    "object-src",
  ]) {
    expect(policy[name]).toEqual(["'none'"]);
  }
});

it("limits upload and checkout exceptions to the relevant resource types", () => {
  vi.stubEnv("PROFILE_PHOTO_PROVIDER", "uploadthing");
  const policy = directives();
  vi.unstubAllEnvs();
  expect(policy["connect-src"]).toEqual([
    "'self'",
    "https://*.ingest.uploadthing.com",
  ]);
  expect(policy["form-action"]).toEqual([
    "'self'",
    "https://checkout.xendit.co",
  ]);
  expect(policy["img-src"]).toEqual(
    expect.arrayContaining(["'self'", "blob:", "https://*.ufs.sh"]),
  );
});

it("keeps private photo delivery and uploads on the app origin", () => {
  vi.stubEnv("PROFILE_PHOTO_PROVIDER", "cloudinary");
  const policy = directives();
  vi.unstubAllEnvs();
  expect(policy["img-src"]).toEqual([
    "'self'", "data:", "blob:", "https://lh3.googleusercontent.com",
  ]);
  expect(policy["connect-src"]).toEqual(["'self'"]);
});

it("keeps React debugging and local hot reload permissions in development", () => {
  expect(directives(true)["script-src"]).toContain("'unsafe-eval'");
  expect(directives(true)["connect-src"]).toContain("ws://localhost:*");
  expect(contentSecurityPolicy(false)).not.toMatch(
    /unsafe-eval|localhost|127\.0\.0\.1|ws:|vercel-scripts/,
  );
});
