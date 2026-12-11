import { beforeEach, describe, expect, it, vi } from "vitest";
import { accountVisibilityWhere, requireAccountManager } from "./account-authorization";

const mocks = vi.hoisted(() => ({ getSession: vi.fn(), findUser: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: mocks.getSession } } }));
vi.mock("@/lib/prisma", () => ({
  default: { user: { findUnique: mocks.findUser } },
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getSession.mockResolvedValue({
    user: { id: "actor", role: "superadmin" },
    session: { id: "session", impersonatedBy: null },
  });
});

describe("requireAccountManager", () => {
  it.each(["admin", "superadmin"])("accepts persisted %s", async (role) => {
    mocks.findUser.mockResolvedValue({ role });
    expect(await requireAccountManager()).toEqual({ id: "actor", role });
    expect(mocks.getSession).toHaveBeenCalledWith(expect.objectContaining({
      query: { disableCookieCache: true },
    }));
  });

  it.each(["user", "owner", "admin,user", "", null])(
    "rejects persisted %s despite a stale superadmin session",
    async (role) => {
      mocks.findUser.mockResolvedValue({ role });
      await expect(requireAccountManager()).rejects.toThrow("Forbidden");
    },
  );

  it("rejects missing users", async () => {
    mocks.findUser.mockResolvedValue(null);
    await expect(requireAccountManager()).rejects.toThrow("Unauthorized");
  });

  it("rejects active bans", async () => {
    mocks.findUser.mockResolvedValue({ role: "superadmin", banned: true, banExpires: null });
    await expect(requireAccountManager()).rejects.toThrow("Forbidden");
  });

  it("rejects impersonated sessions", async () => {
    mocks.getSession.mockResolvedValue({
      user: { id: "actor", role: "superadmin" },
      session: { impersonatedBy: "staff" },
    });
    mocks.findUser.mockResolvedValue({ role: "superadmin" });
    await expect(requireAccountManager()).rejects.toThrow("Forbidden");
  });

  it("accepts a verified superadmin-impersonated admin as that admin", async () => {
    mocks.getSession.mockResolvedValue({
      user: { id: "actor", role: "admin" },
      session: { id: "session", impersonatedBy: "root" },
    });
    mocks.findUser.mockImplementation(
      async ({ where }: { where: { id: string } }) =>
        where.id === "root"
          ? { role: "superadmin", banned: false, banExpires: null }
          : { role: "admin", banned: false, banExpires: null },
    );
    await expect(requireAccountManager()).resolves.toEqual({
      id: "actor", role: "admin", impersonatedBy: "root",
    });
  });

  it("rejects an impersonated admin when the impersonator is demoted", async () => {
    mocks.getSession.mockResolvedValue({
      user: { id: "actor", role: "admin" },
      session: { id: "session", impersonatedBy: "root" },
    });
    mocks.findUser.mockImplementation(
      async ({ where }: { where: { id: string } }) =>
        where.id === "root"
          ? { role: "admin", banned: false, banExpires: null }
          : { role: "admin", banned: false, banExpires: null },
    );
    await expect(requireAccountManager()).rejects.toThrow("Forbidden");
  });
});

describe("accountVisibilityWhere", () => {
  it("limits admins to regular users, including legacy roles, excluding self", () => {
    expect(accountVisibilityWhere({ id: "actor", role: "admin" })).toEqual({
      id: { not: "actor" },
      OR: [{ role: "user" }, { role: null }, { role: "" }],
    });
  });

  it("allows superadmins to see everyone", () => {
    expect(accountVisibilityWhere({ id: "actor", role: "superadmin" })).toEqual({});
  });

  it("denies a regular actor", () => {
    expect(() => accountVisibilityWhere({ id: "actor", role: "user" })).toThrow("Forbidden");
  });
});
