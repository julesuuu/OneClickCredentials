import { describe, expect, it } from "vitest";
import {
  buildAccountWhere,
  deriveAccountRoleLabel,
  deriveAccountType,
  deriveMissingProfileFields,
  evaluateAccountGuards,
  formatDeletionImpact,
  isAccountBanned,
} from "./account-types";

describe("deriveAccountType", () => {
  it("admin role wins over a profile", () => {
    expect(deriveAccountType("admin", true)).toBe("Admin");
  });
  it("non-admin with profile is a Student", () => {
    expect(deriveAccountType("user", true)).toBe("Student");
    expect(deriveAccountType(null, true)).toBe("Student");
  });
  it("non-admin without profile is a Regular user", () => {
    expect(deriveAccountType("user", false)).toBe("Regular user");
  });
});

describe("deriveAccountRoleLabel", () => {
  it("role is separate from having a student profile (F4)", () => {
    expect(deriveAccountRoleLabel("admin")).toBe("Admin");
    expect(deriveAccountRoleLabel("user")).toBe("Regular user");
    expect(deriveAccountRoleLabel(null)).toBe("Regular user");
  });
});

describe("deriveMissingProfileFields", () => {
  const complete = {
    firstName: "Juan",
    middleName: "Santos",
    lastName: "Dela Cruz",
    citizenship: "Filipino",
    civilStatus: "SINGLE",
    address: "Manila",
    contactEmail: "juan@example.com",
    gender: "MALE",
    birthDate: new Date("2004-01-01"),
    phoneNumber: "09171234567",
    course: "BSIT",
    yearLevel: "FIRST_YEAR",
  };
  it("complete profile has no missing fields", () => {
    expect(deriveMissingProfileFields(complete)).toEqual([]);
    expect(deriveMissingProfileFields(null)).toEqual([]);
  });
  it("names blank and invalid fields (new F4)", () => {
    expect(
      deriveMissingProfileFields({
        ...complete,
        firstName: " ",
        contactEmail: "not-an-email",
        phoneNumber: "123",
        birthDate: null,
      }),
    ).toEqual(["First name", "Contact email", "Birth date", "Phone number"]);
  });
});

describe("formatDeletionImpact", () => {
  it("paid/completed are non-additive subtotals of the total (new F1)", () => {
    const text = formatDeletionImpact({
      requestCount: 3,
      paidRequestCount: 1,
      completedRequestCount: 1,
      appointmentCount: 2,
      paymentCount: 3,
    });
    expect(text).toContain("Requests: 3 requests");
    expect(text).toContain("including 1 paid and 1 completed");
    expect(text).toContain("subtotals can overlap");
    expect(text).toContain("Pickup appointments: 2 appointments");
    expect(text).toContain("Payments: 3 payments");
    expect(text).toContain("permanently removed");
  });
  it("returns null when nothing cascades", () => {
    expect(
      formatDeletionImpact({
        requestCount: 0,
        paidRequestCount: 0,
        completedRequestCount: 0,
        appointmentCount: 0,
        paymentCount: 0,
      }),
    ).toBeNull();
  });
});

describe("isAccountBanned", () => {
  const now = new Date("2026-12-10T00:00:00Z");
  it("no-expiry ban is banned", () => {
    expect(isAccountBanned({ banned: true, banExpires: null }, now)).toBe(true);
  });
  it("expired ban is not banned", () => {
    expect(
      isAccountBanned(
        { banned: true, banExpires: "2026-12-09T00:00:00Z" },
        now,
      ),
    ).toBe(false);
  });
  it("future ban is banned; unbanned flag is not", () => {
    expect(
      isAccountBanned(
        { banned: true, banExpires: "2026-12-11T00:00:00Z" },
        now,
      ),
    ).toBe(true);
    expect(isAccountBanned({ banned: false, banExpires: null }, now)).toBe(
      false,
    );
    expect(isAccountBanned({ banned: null, banExpires: null }, now)).toBe(
      false,
    );
  });
});

describe("evaluateAccountGuards", () => {
  it("blocks acting on yourself", () => {
    const g = evaluateAccountGuards({
      actorId: "a1",
      targetId: "a1",
      targetIsAdmin: true,
      adminCount: 3,
    });
    expect(g.canDemote).toBe(false);
    expect(g.canBan).toBe(false);
    expect(g.canDelete).toBe(false);
    expect(g.canImpersonate).toBe(false);
    expect(g.canRevoke).toBe(false);
    expect(g.revokeDisabledReason).toContain("your own account");
    expect(g.demoteDisabledReason).toContain("your own account");
  });
  it("blocks demoting/deleting the last admin, allows with a second admin", () => {
    const last = evaluateAccountGuards({
      actorId: "a1",
      targetId: "a2",
      targetIsAdmin: true,
      adminCount: 1,
    });
    expect(last.canDemote).toBe(false);
    expect(last.canBan).toBe(false);
    expect(last.canDelete).toBe(false);
    const two = evaluateAccountGuards({
      actorId: "a1",
      targetId: "a2",
      targetIsAdmin: true,
      adminCount: 2,
    });
    expect(two.canDemote).toBe(true);
    expect(two.canDelete).toBe(true);
  });
  it("never impersonates admins, allows regular users", () => {
    expect(
      evaluateAccountGuards({
        actorId: "a1",
        targetId: "a2",
        targetIsAdmin: true,
        adminCount: 2,
      }).canImpersonate,
    ).toBe(false);
    expect(
      evaluateAccountGuards({
        actorId: "a1",
        targetId: "u1",
        targetIsAdmin: false,
        adminCount: 1,
      }).canImpersonate,
    ).toBe(true);
  });
});

describe("buildAccountWhere", () => {
  it("searches student number alongside name and email", () => {
    const where = buildAccountWhere({ search: "2024-001" });
    expect(JSON.stringify(where)).toContain("studentNumber");
    expect(JSON.stringify(where)).toContain("2024-001");
  });
  it("searches the student profile full name (F3)", () => {
    const where = buildAccountWhere({ search: "Maria Clara" });
    expect(JSON.stringify(where)).toContain("fullName");
    expect(JSON.stringify(where)).toContain("Maria Clara");
  });
  it("ignores profileIncomplete for regular accounts (F5 combo)", () => {
    const where = buildAccountWhere({
      type: "regular",
      profileIncomplete: true,
    });
    expect(JSON.stringify(where)).not.toContain("isProfileComplete");
  });
  it("student type requires a profile and a non-admin role", () => {
    const where = buildAccountWhere({ type: "student" });
    expect(JSON.stringify(where)).toContain('"isNot":null');
    expect(JSON.stringify(where)).toContain('"not":"admin"');
  });
  it("role and profile filters are independent (new F2)", () => {
    const adminWithProfile = buildAccountWhere({
      role: "admin",
      profile: "has",
    });
    expect(JSON.stringify(adminWithProfile)).toContain('"role":"admin"');
    expect(JSON.stringify(adminWithProfile)).toContain("isNot");
    const regularNoProfile = buildAccountWhere({
      role: "regular",
      profile: "none",
      profileIncomplete: true,
    });
    expect(JSON.stringify(regularNoProfile)).toContain("is");
    expect(JSON.stringify(regularNoProfile)).not.toContain("isProfileComplete");
  });
  it("active means not banned now, honouring banExpires", () => {
    const now = new Date("2026-12-10T00:00:00Z");
    const where = buildAccountWhere({ banned: "active" }, now);
    expect(JSON.stringify(where)).toContain("banExpires");
  });
});
