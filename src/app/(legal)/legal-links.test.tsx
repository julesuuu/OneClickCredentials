import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CookiePolicy } from "./cookies/cookies";
import { DataProtection } from "./data-protection/data-protection";
import { PrivacyPolicy } from "./privacy-policy/privacy-policy";
import { TermsOfService } from "./terms-of-service/terms-of-service";

const components = [
  { name: "PrivacyPolicy", Component: PrivacyPolicy },
  { name: "TermsOfService", Component: TermsOfService },
  { name: "DataProtection", Component: DataProtection },
  { name: "CookiePolicy", Component: CookiePolicy },
] as const;

const variants = [
  { basePath: "" },
  { basePath: "/dashboard" },
  { basePath: "/admin" },
] as const;

const legalPaths = [
  "/privacy-policy",
  "/terms-of-service",
  "/data-protection",
  "/cookies",
] as const;

describe("legal pages", () => {
  for (const { name, Component } of components) {
    for (const { basePath } of variants) {
      it(`${name} with basePath "${basePath}" renders inside its own shell without bottom buttons`, () => {
        const html = renderToStaticMarkup(<Component basePath={basePath} />);

        expect(html).toContain(
          basePath
            ? 'class="py-4"'
            : 'class="min-h-screen bg-background px-4 py-12"',
        );

        for (const path of legalPaths) {
          for (const prefix of ["", "/dashboard", "/admin"]) {
            expect(html).not.toContain(`href="${prefix}${path}"`);
          }
        }
        expect(html).not.toContain("Back to Home");
        expect(html).not.toContain("Back to Dashboard");
        expect(html).not.toContain("Back to Admin Dashboard");
      });
    }
  }

  it("CookiePolicy lists the cookies set by the platform", () => {
    const html = renderToStaticMarkup(<CookiePolicy />);

    expect(html).toContain("better-auth.session_token");
    expect(html).toContain("better-auth.session_data");
    expect(html).toContain("sidebar_state");
    expect(html).toContain("help-language");
  });
});
