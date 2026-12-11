import { describe, expect, it } from "vitest";
import {
  canManageAccount,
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
    ["superadmin", "admin", ["view", "create", "ban", "unban", "revoke", "setRole", "delete"]],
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

  it("allows a superadmin to view their own account", () => {
    expect(canManageAccount(
      { id: "self", role: "superadmin" },
      { id: "self", role: "superadmin", hasStudentProfile: false },
      "view",
    )).toBe(true);
  });
});
