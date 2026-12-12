import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DataProtection } from "./data-protection/data-protection";
import { PrivacyPolicy } from "./privacy-policy/privacy-policy";
import { TermsOfService } from "./terms-of-service/terms-of-service";

const components = [
  {
    name: "PrivacyPolicy",
    Component: PrivacyPolicy,
    crossLinks: ["/data-protection", "/terms-of-service"],
  },
  {
    name: "TermsOfService",
    Component: TermsOfService,
    crossLinks: ["/privacy-policy", "/data-protection"],
  },
  {
    name: "DataProtection",
    Component: DataProtection,
    crossLinks: ["/privacy-policy", "/terms-of-service"],
  },
] as const;

const variants = [
  { basePath: "", backHref: "/", backLabel: "Back to Home" },
  {
    basePath: "/dashboard",
    backHref: "/dashboard",
    backLabel: "Back to Dashboard",
  },
  {
    basePath: "/admin",
    backHref: "/admin",
    backLabel: "Back to Admin Dashboard",
  },
] as const;

describe("legal page links", () => {
  for (const { name, Component, crossLinks } of components) {
    for (const { basePath, backHref, backLabel } of variants) {
      it(`${name} with basePath "${basePath}" links inside its own shell`, () => {
        const html = renderToStaticMarkup(
          <Component basePath={basePath} />,
        );

        for (const path of crossLinks) {
          expect(html).toContain(`href="${basePath}${path}"`);
          for (const wrongBasePath of ["", "/dashboard", "/admin"]) {
            if (wrongBasePath !== basePath) {
              expect(html).not.toContain(
                `href="${wrongBasePath}${path}"`,
              );
            }
          }
        }
        expect(html).toContain(`href="${backHref}">${backLabel}`);
        expect(html).toContain(
          basePath
            ? 'class="py-4"'
            : 'class="min-h-screen bg-background px-4 py-12"',
        );
      });
    }
  }
});
