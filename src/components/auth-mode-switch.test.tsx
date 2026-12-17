import type { AnchorHTMLAttributes, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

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

import { AuthModeSwitch } from "./auth-mode-switch";

describe("AuthModeSwitch", () => {
  it("renders Sign In then Sign Up links and marks Sign Up active with the thumb right", () => {
    const html = renderToStaticMarkup(
      <AuthModeSwitch mode="sign-up" onSelect={() => {}} />,
    );

    expect(html).toContain('aria-label="Sign in or sign up"');
    expect(html.indexOf('href="/auth/sign-in"')).toBeLessThan(
      html.indexOf('href="/auth/sign-up"'),
    );
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/href="\/auth\/sign-up"[^>]*aria-current="page"/);
    expect(html).toContain('data-mode="sign-up"');
    expect(html).toContain("translate-x-full");
  });

  it("marks Sign In active with the thumb left", () => {
    const html = renderToStaticMarkup(
      <AuthModeSwitch mode="sign-in" onSelect={() => {}} />,
    );

    expect(html).toMatch(/href="\/auth\/sign-in"[^>]*aria-current="page"/);
    expect(html).toContain('data-mode="sign-in"');
    expect(html).toContain("translate-x-0");
    expect(html).not.toContain("translate-x-full");
  });
});
