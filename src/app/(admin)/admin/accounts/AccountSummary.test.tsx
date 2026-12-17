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

import { AccountSummary } from "./AccountSummary";
import type { AccountDetail } from "./account-types";

const account = {
  id: "u1",
  name: "Juan",
  email: "j@x.com",
  role: "user",
  emailVerified: true,
  createdAt: "2026-01-02T00:00:00.000Z",
  twoFactorEnabled: false,
  studentProfile: {
    fullName: "Juan Dela Cruz",
    studentNumber: "2024-001",
    course: "BSIT",
    yearLevel: "FIRST_YEAR",
    isProfileComplete: true,
  },
  requests: [
    {
      id: "r1",
      referenceNumber: "REQ-1",
      status: "Pending",
      createdAt: "2026-12-01T00:00:00.000Z",
    },
  ],
} as unknown as AccountDetail;

describe("AccountSummary", () => {
  it("links request references for admins", () => {
    const html = renderToStaticMarkup(
      <AccountSummary account={account} viewer={{ id: "a1", role: "admin" }} />,
    );
    expect(html).toContain("Juan Dela Cruz");
    expect(html).toContain("2024-001");
    expect(html).toContain('href="/admin/requests?request=r1"');
  });

  it("keeps request references link-free for superadmins", () => {
    const html = renderToStaticMarkup(
      <AccountSummary
        account={account}
        viewer={{ id: "s1", role: "superadmin" }}
      />,
    );
    expect(html).toContain("REQ-1");
    expect(html).not.toContain("/admin/requests?request=r1");
  });
});
