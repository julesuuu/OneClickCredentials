import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ForbiddenError,
  UnauthorizedError,
  isAuthError,
  requireAdmin,
  requireCompleteStudentProfile,
  requireFreshSession,
  requireStudent,
  requireSuperadmin,
  resolveAuthDestination,
} from "./auth-guards";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  findUser: vi.fn(),
  findProfile: vi.fn(),
  headers: new Headers({ cookie: "verified-by-provider" }),
}));

vi.mock("next/headers", () => ({ headers: async () => mocks.headers }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: mocks.getSession } } }));
vi.mock("@/lib/prisma", () => ({
  default: {
    user: { findUnique: mocks.findUser },
    studentProfile: { findUnique: mocks.findProfile },
  },
}));

const session = {
  user: { id: "actor", role: "admin", name: "Actor" },
  session: { id: "session", userId: "actor", impersonatedBy: null },
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getSession.mockResolvedValue(session);
  mocks.findUser.mockResolvedValue({
    id: "actor", role: "admin", banned: false, banExpires: null,
  });
  mocks.findProfile.mockResolvedValue({ id: "profile", isProfileComplete: true });
});

describe("fresh authorization guards", () => {
  it("bypasses cookie cache and preserves the session shape", async () => {
    expect(await requireAdmin()).toEqual(session);
    expect(mocks.getSession).toHaveBeenCalledWith({
      headers: mocks.headers,
      query: { disableCookieCache: true },
    });
    expect(mocks.findUser).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "actor" },
    }));
  });

  it("denies a stale admin role after demotion", async () => {
    mocks.findUser.mockResolvedValue({ role: "user" });
    await expect(requireAdmin()).rejects.toThrow("Forbidden");
    expect((await requireStudent()).user.role).toBe("user");
  });

  it.each([requireAdmin, requireSuperadmin, requireStudent])(
    "%s rejects unauthenticated and revoked sessions",
    async (guard) => {
      mocks.getSession.mockResolvedValue(null);
      await expect(guard()).rejects.toThrow("Unauthorized");
      expect(mocks.findUser).not.toHaveBeenCalled();
    },
  );

  it.each([requireAdmin, requireSuperadmin, requireStudent])(
    "%s rejects deleted users",
    async (guard) => {
      mocks.findUser.mockResolvedValue(null);
      await expect(guard()).rejects.toThrow("Unauthorized");
    },
  );

  it.each([null, new Date(Date.now() + 60_000)])(
    "rejects an active ban expiring %s",
    async (banExpires) => {
      mocks.findUser.mockResolvedValue({ role: "admin", banned: true, banExpires });
      await expect(requireAdmin()).rejects.toThrow("Forbidden");
    },
  );

  it("allows an expired ban without changing the stored account", async () => {
    mocks.findUser.mockResolvedValue({
      role: "admin", banned: true, banExpires: new Date(Date.now() - 60_000),
    });
    await expect(requireAdmin()).resolves.toEqual(session);
  });

  it("treats a ban as expired at its exact expiry", async () => {
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    try {
      mocks.findUser.mockResolvedValue({
        role: "admin", banned: true, banExpires: new Date(now),
      });
      await expect(requireAdmin()).resolves.toEqual(session);
    } finally {
      clock.mockRestore();
    }
  });

  it.each(["user", "superadmin"])("rejects an active ban for %s", async (role) => {
    mocks.findUser.mockResolvedValue({ role, banned: true, banExpires: null });
    await expect(role === "user" ? requireStudent() : requireSuperadmin())
      .rejects.toThrow("Forbidden");
  });

  it.each(["owner", "admin,user"])("denies unknown role %s everywhere", async (role) => {
    mocks.findUser.mockResolvedValue({ role });
    for (const guard of [requireAdmin, requireSuperadmin, requireStudent]) {
      await expect(guard()).rejects.toThrow("Forbidden");
    }
  });

  it.each(["admin", "superadmin"])(
    "excludes %s from student access even with a student profile",
    async (role) => {
      mocks.findUser.mockResolvedValue({ role });
      await expect(requireCompleteStudentProfile()).rejects.toThrow();
      expect(mocks.findProfile).not.toHaveBeenCalled();
    },
  );

  it("keeps admin and superadmin guards separate", async () => {
    await expect(requireSuperadmin()).rejects.toThrow("Forbidden");
    mocks.findUser.mockResolvedValue({ role: "superadmin" });
    await expect(requireAdmin()).rejects.toThrow("Forbidden");
    expect((await requireSuperadmin()).user.role).toBe("superadmin");
  });

  it.each(["admin", "superadmin"])("rejects impersonation in the %s guard", async (role) => {
    mocks.getSession.mockResolvedValue({
      ...session, session: { ...session.session, impersonatedBy: "staff" },
    });
    mocks.findUser.mockResolvedValue({ role });
    await expect(role === "admin" ? requireAdmin() : requireSuperadmin())
      .rejects.toThrow("Forbidden");
  });

  it("allows a superadmin-impersonated admin in the admin guard", async () => {
    mocks.getSession.mockResolvedValue({
      ...session,
      session: { ...session.session, impersonatedBy: "root" },
    });
    mocks.findUser.mockImplementation(
      async ({ where }: { where: { id: string } }) =>
        where.id === "root"
          ? { role: "superadmin", banned: false, banExpires: null }
          : { role: "admin", banned: false, banExpires: null },
    );
    await expect(requireAdmin()).resolves.toEqual(
      expect.objectContaining({ user: expect.objectContaining({ role: "admin" }) }),
    );
  });

  it.each([
    { role: "admin", banned: false, banExpires: null },
    { role: "superadmin", banned: true, banExpires: null },
  ])("rejects an impersonated admin when the impersonator is %j", async (impersonator) => {
    mocks.getSession.mockResolvedValue({
      ...session,
      session: { ...session.session, impersonatedBy: "root" },
    });
    mocks.findUser.mockImplementation(
      async ({ where }: { where: { id: string } }) =>
        where.id === "root" ? impersonator : { role: "admin", banned: false, banExpires: null },
    );
    await expect(requireAdmin()).rejects.toThrow("Forbidden");
  });

  it("allows the effective student in a provider-verified impersonated session", async () => {
    mocks.getSession.mockResolvedValue({
      ...session,
      user: { ...session.user, role: "user" },
      session: { ...session.session, impersonatedBy: "staff" },
    });
    mocks.findUser.mockResolvedValue({ role: "user" });
    const result = await requireCompleteStudentProfile();
    expect(result.session.session.impersonatedBy).toBe("staff");
    expect(result.profile.id).toBe("profile");
  });

  it.each([null, ""])("allows legacy regular-user role %s", async (role) => {
    mocks.findUser.mockResolvedValue({ role });
    await expect(requireStudent()).resolves.toBeDefined();
  });

  it("continues requiring a complete profile for document requests", async () => {
    mocks.findUser.mockResolvedValue({ role: "user" });
    mocks.findProfile.mockResolvedValue(null);
    await expect(requireCompleteStudentProfile()).rejects.toThrow(
      "Complete your profile before requesting documents.",
    );
  });
});

describe("typed auth errors", () => {
  it("throws typed errors with the preserved legacy messages", async () => {
    mocks.getSession.mockResolvedValue(null);
    await expect(requireFreshSession()).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
    await expect(requireFreshSession()).rejects.toThrow("Unauthorized");

    mocks.getSession.mockResolvedValue(session);
    mocks.findUser.mockResolvedValue({ role: "admin", banned: true, banExpires: null });
    await expect(requireFreshSession()).rejects.toBeInstanceOf(ForbiddenError);
    await expect(requireFreshSession()).rejects.toThrow("Forbidden");

    mocks.findUser.mockResolvedValue({ role: "superadmin" });
    await expect(requireAdmin()).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("recognizes only typed auth errors", async () => {
    expect(isAuthError(new UnauthorizedError())).toBe(true);
    expect(isAuthError(new ForbiddenError())).toBe(true);
    expect(isAuthError(new Error("Forbidden"))).toBe(false);
    expect(isAuthError(new Error("Unauthorized"))).toBe(false);
    expect(isAuthError(new Error("database is down"))).toBe(false);
    expect(
      isAuthError(new Error("Complete your profile before requesting documents.")),
    ).toBe(false);
    expect(isAuthError("Forbidden")).toBe(false);
    expect(isAuthError(null)).toBe(false);
    expect(isAuthError(undefined)).toBe(false);
  });
});

describe("resolveAuthDestination", () => {
  it("returns null for unauthenticated and deleted-user sessions", async () => {
    mocks.getSession.mockResolvedValue(null);
    await expect(resolveAuthDestination()).resolves.toBeNull();

    mocks.getSession.mockResolvedValue(session);
    mocks.findUser.mockResolvedValue(null);
    await expect(resolveAuthDestination()).resolves.toBeNull();
  });

  it("routes banned and unknown-role sessions to sign-in", async () => {
    mocks.findUser.mockResolvedValue({ role: "admin", banned: true, banExpires: null });
    await expect(resolveAuthDestination()).resolves.toBe("/auth/sign-in");

    mocks.findUser.mockResolvedValue({ role: "owner" });
    await expect(resolveAuthDestination()).resolves.toBe("/auth/sign-in");
  });

  it.each([
    ["user", "/dashboard"],
    [null, "/dashboard"],
    ["admin", "/admin"],
    ["superadmin", "/superadmin/accounts"],
  ])("routes persisted role %s to %s", async (role, destination) => {
    mocks.findUser.mockResolvedValue({ role, banned: false, banExpires: null });
    await expect(resolveAuthDestination()).resolves.toBe(destination);
  });

  it("routes impersonated sessions to the effective student's dashboard", async () => {
    mocks.getSession.mockResolvedValue({
      ...session,
      user: { ...session.user, role: "user" },
      session: { ...session.session, impersonatedBy: "staff" },
    });
    mocks.findUser.mockResolvedValue({ role: "user" });
    await expect(resolveAuthDestination()).resolves.toBe("/dashboard");
  });

  it("routes a verified superadmin-impersonated admin to the admin home", async () => {
    mocks.getSession.mockResolvedValue({
      ...session,
      session: { ...session.session, impersonatedBy: "root" },
    });
    mocks.findUser.mockImplementation(
      async ({ where }: { where: { id: string } }) =>
        where.id === "root"
          ? { role: "superadmin", banned: false, banExpires: null }
          : { role: "admin", banned: false, banExpires: null },
    );
    await expect(resolveAuthDestination()).resolves.toBe("/admin");
  });

  it("routes an unverified impersonated admin to sign-in", async () => {
    mocks.getSession.mockResolvedValue({
      ...session,
      session: { ...session.session, impersonatedBy: "staff" },
    });
    mocks.findUser.mockResolvedValue({ role: "admin", banned: false, banExpires: null });
    await expect(resolveAuthDestination()).resolves.toBe("/auth/sign-in");
  });

  it("lets Next.js switch to dynamic rendering without logging an auth error", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const signal = Object.assign(new Error("Dynamic server usage"), {
      digest: "DYNAMIC_SERVER_USAGE",
    });
    mocks.getSession.mockRejectedValue(signal);

    try {
      await expect(resolveAuthDestination()).rejects.toBe(signal);
      expect(consoleError).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  it("rethrows and logs non-auth infrastructure errors instead of signing in", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const boom = new Error("database is down");
    mocks.findUser.mockRejectedValue(boom);

    try {
      await expect(resolveAuthDestination()).rejects.toBe(boom);
      expect(consoleError).toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  it("rethrows session-provider failures that are not auth errors", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const boom = new Error("provider unavailable");
    mocks.getSession.mockRejectedValue(boom);

    try {
      await expect(resolveAuthDestination()).rejects.toBe(boom);
    } finally {
      consoleError.mockRestore();
    }
  });
});
