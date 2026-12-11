import { beforeEach, describe, expect, it, vi } from "vitest";
import { resolveRequestStaffActor } from "./request-actor";

const mocks = vi.hoisted(() => ({
  findUser: vi.fn(),
  headers: new Headers(),
}));

vi.mock("next/headers", () => ({ headers: async () => mocks.headers }));
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: vi.fn() } },
}));
vi.mock("@/lib/prisma", () => ({
  default: {
    user: { findUnique: mocks.findUser },
  },
}));

type SessionArg = Parameters<typeof resolveRequestStaffActor>[0];

const staffRow = (overrides: Record<string, unknown> = {}) => ({
  id: "staff_1",
  name: "Ada Admin",
  email: "ada@example.com",
  role: "admin",
  banned: false,
  banExpires: null,
  ...overrides,
});

const studentRow = (overrides: Record<string, unknown> = {}) => ({
  id: "student_1",
  name: "Stu Dent",
  email: "student@example.com",
  role: "user",
  banned: false,
  banExpires: null,
  ...overrides,
});

function makeSession({
  targetId = "student_1",
  targetRole = "user",
  impersonatedBy = "staff_1",
}: {
  targetId?: string;
  targetRole?: string;
  impersonatedBy?: string | null;
} = {}): SessionArg {
  return {
    user: {
      id: targetId,
      email: "student@example.com",
      name: "Stu Dent",
      role: targetRole,
    },
    session: { id: "session_1", userId: targetId, impersonatedBy },
  } as unknown as SessionArg;
}

function mockDb({
  staff = staffRow(),
  student = studentRow(),
}: {
  staff?: ReturnType<typeof staffRow> | null;
  student?: ReturnType<typeof studentRow> | null;
} = {}) {
  mocks.findUser.mockImplementation(async ({ where }: { where: { id: string } }) =>
    where.id === "staff_1" ? staff : where.id === "student_1" ? student : null,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mockDb();
});

describe("resolveRequestStaffActor", () => {
  it("returns null without a database lookup for an ordinary student session", async () => {
    await expect(
      resolveRequestStaffActor(makeSession({ impersonatedBy: null })),
    ).resolves.toBeNull();
    expect(mocks.findUser).not.toHaveBeenCalled();
  });

  it("returns null when the session carries no impersonation metadata", async () => {
    const session = makeSession({ impersonatedBy: null });
    // Older/shaped test sessions may omit the session record entirely.
    delete (session as { session?: unknown }).session;

    await expect(resolveRequestStaffActor(session)).resolves.toBeNull();
    expect(mocks.findUser).not.toHaveBeenCalled();
  });

  it("returns the persisted admin snapshot for a valid impersonator", async () => {
    const result = await resolveRequestStaffActor(makeSession());

    expect(result).toEqual({ id: "staff_1", name: "Ada Admin", role: "admin" });
    expect(mocks.findUser).toHaveBeenCalledWith({
      where: { id: "staff_1" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        banned: true,
        banExpires: true,
      },
    });
    expect(mocks.findUser).toHaveBeenCalledWith({
      where: { id: "student_1" },
      select: { id: true, role: true },
    });
  });

  it("returns a superadmin snapshot from current database state, not the stale session", async () => {
    mockDb({ staff: staffRow({ role: "superadmin", name: "Sue Super" }) });

    // The effective (student) session role is deliberately misleading/stale.
    await expect(
      resolveRequestStaffActor(makeSession({ targetRole: "admin" })),
    ).resolves.toEqual({ id: "staff_1", name: "Sue Super", role: "superadmin" });
  });

  it("allows an impersonator whose ban has expired", async () => {
    mockDb({
      staff: staffRow({
        banned: true,
        banExpires: new Date(Date.now() - 60_000),
      }),
    });

    await expect(resolveRequestStaffActor(makeSession())).resolves.toEqual({
      id: "staff_1",
      name: "Ada Admin",
      role: "admin",
    });
  });

  it("treats a ban expiry at the current instant as expired", async () => {
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    mockDb({ staff: staffRow({ banned: true, banExpires: new Date(now) }) });

    try {
      await expect(resolveRequestStaffActor(makeSession())).resolves.toEqual({
        id: "staff_1",
        name: "Ada Admin",
        role: "admin",
      });
    } finally {
      clock.mockRestore();
    }
  });

  it("rejects a deleted impersonator", async () => {
    mockDb({ staff: null });

    await expect(resolveRequestStaffActor(makeSession())).rejects.toThrow(
      "Forbidden",
    );
  });

  it.each([
    ["indefinite", null],
    ["future", new Date(Date.now() + 60_000)],
  ])("rejects an impersonator with an active (%s) ban", async (_label, banExpires) => {
    mockDb({ staff: staffRow({ banned: true, banExpires }) });

    await expect(resolveRequestStaffActor(makeSession())).rejects.toThrow(
      "Forbidden",
    );
  });

  it.each(["user", null, "", "owner"])(
    "rejects an impersonator demoted to non-staff role %j",
    async (role) => {
      mockDb({ staff: staffRow({ role }) });

      await expect(resolveRequestStaffActor(makeSession())).rejects.toThrow(
        "Forbidden",
      );
    },
  );

  it("rejects impersonation where the impersonator is the effective target", async () => {
    mockDb({
      staff: staffRow(),
      student: staffRow({ id: "student_1", role: "admin" }),
    });

    await expect(
      resolveRequestStaffActor(
        makeSession({ impersonatedBy: "student_1", targetId: "student_1" }),
      ),
    ).rejects.toThrow("Forbidden");
  });

  it.each(["admin", "superadmin"])(
    "rejects when the effective target has been promoted to %s in the database",
    async (role) => {
      mockDb({ student: studentRow({ role }) });

      // Session still claims a plain student; persisted state wins.
      await expect(
        resolveRequestStaffActor(makeSession({ targetRole: "user" })),
      ).rejects.toThrow("Forbidden");
    },
  );

  it("rejects when the effective target no longer exists", async () => {
    mockDb({ student: null });

    await expect(resolveRequestStaffActor(makeSession())).rejects.toThrow(
      "Forbidden",
    );
  });

  it("rejects when the effective target has an unknown persisted role", async () => {
    mockDb({ student: studentRow({ role: "owner" }) });

    await expect(resolveRequestStaffActor(makeSession())).rejects.toThrow(
      "Forbidden",
    );
  });
});
