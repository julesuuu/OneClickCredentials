import { describe, expect, it } from "vitest";
import {
  ACCOUNT_SECTIONS,
  accountSectionForSegment,
  labelForSegment,
  roleHomeLabel,
  segmentFromPathname,
  studentRedirectForSegment,
} from "./account-shell";

describe("account sections", () => {
  it("lists Account then Security with account hrefs", () => {
    expect(ACCOUNT_SECTIONS).toEqual([
      { id: "settings", label: "Account", href: "/account/settings" },
      { id: "security", label: "Security", href: "/account/security" },
    ]);
  });

  it("resolves known segments", () => {
    expect(accountSectionForSegment("settings")?.label).toBe("Account");
    expect(accountSectionForSegment("security")?.label).toBe("Security");
  });

  it("returns null for unknown or missing segments", () => {
    expect(accountSectionForSegment("api-keys")).toBeNull();
    expect(accountSectionForSegment("")).toBeNull();
    expect(accountSectionForSegment(undefined)).toBeNull();
  });
});

describe("labelForSegment", () => {
  it("uses library labels for known views", () => {
    expect(labelForSegment("settings")).toBe("Account");
    expect(labelForSegment("security")).toBe("Security");
  });

  it("prettifies unknown segments", () => {
    expect(labelForSegment("api-keys")).toBe("Api keys");
    expect(labelForSegment("organizations")).toBe("Organizations");
    expect(labelForSegment("teams")).toBe("Teams");
  });

  it("defaults to Account for a missing segment", () => {
    expect(labelForSegment(undefined)).toBe("Account");
    expect(labelForSegment("")).toBe("Account");
  });
});

describe("segmentFromPathname", () => {
  it("extracts the segment after /account", () => {
    expect(segmentFromPathname("/account/settings")).toBe("settings");
    expect(segmentFromPathname("/account/security")).toBe("security");
    expect(segmentFromPathname("/account/api-keys")).toBe("api-keys");
  });

  it("returns empty string when there is no segment", () => {
    expect(segmentFromPathname("/account")).toBe("");
    expect(segmentFromPathname("/account/")).toBe("");
  });
});

describe("roleHomeLabel", () => {
  it("labels each role home", () => {
    expect(roleHomeLabel("/dashboard")).toBe("Dashboard");
    expect(roleHomeLabel("/admin")).toBe("Admin");
    expect(roleHomeLabel("/superadmin/accounts")).toBe("Accounts");
  });

  it("falls back to Home for unknown hrefs", () => {
    expect(roleHomeLabel("/")).toBe("Home");
  });
});

describe("studentRedirectForSegment", () => {
  it("sends settings to the student profile", () => {
    expect(studentRedirectForSegment("settings")).toBe("/dashboard/profile");
  });

  it("sends security to the student security page", () => {
    expect(studentRedirectForSegment("security")).toBe("/dashboard/security");
  });

  it("sends any other segment home", () => {
    expect(studentRedirectForSegment("api-keys")).toBe("/dashboard");
    expect(studentRedirectForSegment("")).toBe("/dashboard");
  });
});
