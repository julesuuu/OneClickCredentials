import type { AnchorHTMLAttributes, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const location = vi.hoisted(() => ({ pathname: "/auth/sign-up" }));

vi.mock("next/navigation", () => ({
  usePathname: () => location.pathname,
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@daveyplate/better-auth-ui", () => ({
  AuthView: ({
    view,
    cardHeader,
    classNames,
  }: {
    view: string;
    cardHeader?: ReactNode;
    classNames: { footer?: string };
  }) => (
    <div
      data-mock-auth-view
      data-view={view}
      data-footer-class={classNames.footer}
    >
      {cardHeader}
    </div>
  ),
}));

import { AuthModeCard } from "./auth-mode-card";

describe("AuthModeCard", () => {
  it("follows the current pathname when initialMode is stale after history restore", () => {
    location.pathname = "/auth/sign-up";

    const html = renderToStaticMarkup(
      <AuthModeCard
        initialMode="sign-in"
        redirectTo="/dashboard"
        classNames={{}}
        descriptions={{
          "sign-in": "Sign in description",
          "sign-up": "Sign up description",
        }}
      />,
    );

    expect(html).toContain('data-mode="sign-up"');
    expect(html).toContain('data-view="SIGN_UP"');
    expect(html).toContain("Create your account");
    expect(html).toContain("Sign up description");
    expect(html).not.toContain("Welcome back");
    expect(html).toContain('data-footer-class="hidden"');
    expect(html).toContain("translate-x-full");
    expect(html).toContain("All fields are required.");
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
  });

  it("matches the server-provided mode on a direct load", () => {
    location.pathname = "/auth/sign-in";

    const html = renderToStaticMarkup(
      <AuthModeCard
        initialMode="sign-in"
        redirectTo="/dashboard"
        classNames={{}}
        descriptions={{
          "sign-in": "Sign in description",
          "sign-up": "Sign up description",
        }}
      />,
    );

    expect(html).toContain('data-mode="sign-in"');
    expect(html).toContain('data-view="SIGN_IN"');
    expect(html).toContain("Welcome back");
    expect(html).not.toContain("translate-x-full");
  });
});
