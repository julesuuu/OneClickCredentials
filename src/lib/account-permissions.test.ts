import { describe, expect, it } from "vitest";
import {
  canManageAccount,
  isActivelyBanned,
  normalizeRole,
  type AccountAction,
  type AppRole,
} from "./account-permissions";

describe("normalizeRole", () => {
  it.each([
    [null, "user"],
    [undefined, "user"],
    ["", "user"],
    ["user", "user"],
    ["admin", "admin"],
    ["superadmin", "superadmin"],
    ["owner", null],
    ["admin,user", null],
    [" admin ", null],
    [" ", null],
  ])("normalizes %s to %s", (input, expected) => {
    expect(normalizeRole(input)).toBe(expected);
  });
});

describe("canManageAccount", () => {
  const actions: AccountAction[] = [
    "view", "create", "ban", "unban", "revoke", "impersonate", "setRole", "delete",
  ];
  const cases: [AppRole, AppRole | null, AccountAction[]][] = [
    ["user", "user", []],
    ["user", "admin", []],
    ["user", "superadmin", []],
    ["admin", "user", ["view", "create", "ban", "unban", "revoke", "impersonate"]],
    ["admin", "admin", []],
    ["admin", "superadmin", []],
    ["admin", null, []],
    ["superadmin", "user", actions],
    ["superadmin", "admin", ["view", "create", "ban", "unban", "revoke", "impersonate", "setRole", "delete"]],
    ["superadmin", "superadmin", ["view"]],
    ["superadmin", null, ["view"]],
  ];

  for (const [actorRole, targetRole, allowed] of cases) {
    it.each(actions)(`${actorRole} -> ${targetRole}: %s`, (action) => {
      expect(canManageAccount(
        { id: "actor", role: actorRole },
        { id: "target", role: targetRole, hasStudentProfile: true },
        action,
      )).toBe(allowed.includes(action));
    });
  }

  it.each(actions.filter((action) => action !== "view"))(
    "denies self %s",
    (action) => {
      expect(canManageAccount(
        { id: "self", role: "superadmin" },
        { id: "self", role: "user", hasStudentProfile: true },
        action,
      )).toBe(false);
    },
  );

  it.each<AppRole>(["admin", "superadmin"])(
    "%s cannot impersonate a user without a student profile",
    (role) => {
      expect(canManageAccount(
        { id: "actor", role },
        { id: "target", role: "user", hasStudentProfile: false },
        "impersonate",
      )).toBe(false);
    },
  );

  it.each([true, false])(
    "allows a superadmin to impersonate an unbanned admin (hasStudentProfile=%s)",
    (hasStudentProfile) => {
      expect(canManageAccount(
        { id: "actor", role: "superadmin" },
        { id: "target", role: "admin", hasStudentProfile },
        "impersonate",
      )).toBe(true);
    },
  );

  it("denies impersonating an actively banned admin", () => {
    expect(canManageAccount(
      { id: "actor", role: "superadmin" },
      {
        id: "target", role: "admin", hasStudentProfile: false,
        banned: true, banExpires: null,
      },
      "impersonate",
    )).toBe(false);
  });

  it("denies nested impersonation from an impersonated session", () => {
    expect(canManageAccount(
      { id: "actor", role: "admin", impersonatedBy: "root" },
      { id: "target", role: "user", hasStudentProfile: true },
      "impersonate",
    )).toBe(false);
    expect(canManageAccount(
      { id: "actor", role: "superadmin", impersonatedBy: "other-root" },
      { id: "target", role: "admin", hasStudentProfile: false },
      "impersonate",
    )).toBe(false);
  });

  it("allows a superadmin to view their own account", () => {
    expect(canManageAccount(
      { id: "self", role: "superadmin" },
      { id: "self", role: "superadmin", hasStudentProfile: false },
      "view",
    )).toBe(true);
  });

  describe("actively banned targets", () => {
    const now = new Date("2026-12-10T00:00:00Z");

    it.each<AppRole>(["admin", "superadmin"])(
      "%s cannot impersonate a student banned with no expiry",
      (role) => {
        expect(canManageAccount(
          { id: "actor", role },
          {
            id: "target", role: "user", hasStudentProfile: true,
            banned: true, banExpires: null,
          },
          "impersonate",
          now,
        )).toBe(false);
      },
    );

    it.each<AppRole>(["admin", "superadmin"])(
      "%s cannot impersonate a student banned into the future",
      (role) => {
        expect(canManageAccount(
          { id: "actor", role },
          {
            id: "target", role: "user", hasStudentProfile: true,
            banned: true, banExpires: new Date("2026-12-11T00:00:00Z"),
          },
          "impersonate",
          now,
        )).toBe(false);
      },
    );

    it("allows impersonation once the ban has expired, including at exact expiry", () => {
      const target = {
        id: "target", role: "user" as const, hasStudentProfile: true,
        banned: true, banExpires: new Date("2026-12-10T00:00:00Z"),
      };
      expect(canManageAccount(
        { id: "actor", role: "admin" }, target, "impersonate", now,
      )).toBe(true);
      expect(canManageAccount(
        { id: "actor", role: "admin" }, target, "impersonate",
        new Date("2026-12-10T00:00:01Z"),
      )).toBe(true);
    });

    it("leaves every other capability unchanged for a banned student", () => {
      const target = {
        id: "target", role: "user" as const, hasStudentProfile: true,
        banned: true, banExpires: null,
      };
      expect(canManageAccount(
        { id: "actor", role: "admin" }, target, "view", now,
      )).toBe(true);
      expect(canManageAccount(
        { id: "actor", role: "admin" }, target, "unban", now,
      )).toBe(true);
      expect(canManageAccount(
        { id: "actor", role: "admin" }, target, "revoke", now,
      )).toBe(true);
      expect(canManageAccount(
        { id: "actor", role: "superadmin" }, target, "setRole", now,
      )).toBe(true);
      expect(canManageAccount(
        { id: "actor", role: "superadmin" }, target, "delete", now,
      )).toBe(true);
    });
  });
});

describe("isActivelyBanned", () => {
  const now = new Date("2026-12-10T00:00:00Z");

  it("treats no-expiry and future bans as active", () => {
    expect(isActivelyBanned({ banned: true, banExpires: null }, now)).toBe(true);
    expect(
      isActivelyBanned(
        { banned: true, banExpires: "2026-12-11T00:00:00Z" }, now,
      ),
    ).toBe(true);
  });

  it("treats past and exact-expiry bans as expired", () => {
    expect(
      isActivelyBanned(
        { banned: true, banExpires: "2026-12-09T00:00:00Z" }, now,
      ),
    ).toBe(false);
    expect(
      isActivelyBanned(
        { banned: true, banExpires: "2026-12-10T00:00:00Z" }, now,
      ),
    ).toBe(false);
  });

  it("treats unbanned targets as inactive regardless of expiry", () => {
    expect(isActivelyBanned({ banned: false, banExpires: null }, now)).toBe(false);
    expect(isActivelyBanned({ banned: null, banExpires: null }, now)).toBe(false);
    expect(isActivelyBanned({}, now)).toBe(false);
  });
});
