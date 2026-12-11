import { beforeEach, describe, expect, it, vi } from "vitest";
import prisma from "@/lib/prisma";
import { requireAccountManager } from "@/lib/account-authorization";
import type { AppRole } from "@/lib/account-permissions";
import {
  getAccountDetail,
  listAccounts,
  resolveStudentProfileUserId,
} from "./actions";

vi.mock("@/lib/auth-guards", () => ({
  requireAdmin: vi.fn(),
  requireFreshSession: vi.fn(),
}));

vi.mock("@/lib/account-authorization", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/account-authorization")>();
  return { ...actual, requireAccountManager: vi.fn() };
});

vi.mock("@/lib/prisma", () => ({
  default: {
    user: {
      findMany: vi.fn(),
      count: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
    },
    studentProfile: { findFirst: vi.fn(), findUnique: vi.fn() },
    documentRequest: { count: vi.fn() },
    appointment: { count: vi.fn() },
    payment: { count: vi.fn() },
  },
}));

const requireAccountManagerMock = requireAccountManager as unknown as ReturnType<
  typeof vi.fn
>;
const userFindMany = prisma.user.findMany as unknown as ReturnType<typeof vi.fn>;
const userCount = prisma.user.count as unknown as ReturnType<typeof vi.fn>;
const userFindFirst = prisma.user.findFirst as unknown as ReturnType<
  typeof vi.fn
>;
const userFindUnique = prisma.user.findUnique as unknown as ReturnType<
  typeof vi.fn
>;
const studentProfileFindFirst = prisma.studentProfile
  .findFirst as unknown as ReturnType<typeof vi.fn>;
const studentProfileFindUnique = prisma.studentProfile
  .findUnique as unknown as ReturnType<typeof vi.fn>;
const documentRequestCount = prisma.documentRequest
  .count as unknown as ReturnType<typeof vi.fn>;
const appointmentCount = prisma.appointment.count as unknown as ReturnType<
  typeof vi.fn
>;
const paymentCount = prisma.payment.count as unknown as ReturnType<
  typeof vi.fn
>;

interface FixtureProfile {
  id: string;
  fullName: string;
  studentNumber: string;
  course: string;
  yearLevel: string;
  isProfileComplete: boolean;
  firstName: string;
  middleName: string;
  lastName: string;
  citizenship: string;
  civilStatus: string;
  address: string;
  contactEmail: string;
  gender: string;
  birthDate: Date;
  phoneNumber: string;
}

interface FixtureUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: string | null;
  banned: boolean;
  banReason: string | null;
  banExpires: Date | null;
  createdAt: Date;
  twoFactorEnabled: boolean;
  studentProfile: FixtureProfile | null;
  documentRequests: {
    id: string;
    referenceNumber: string;
    status: string;
    createdAt: Date;
  }[];
}

function makeProfile(overrides: Partial<FixtureProfile> = {}): FixtureProfile {
  return {
    id: "profile_1",
    fullName: "Juan Dela Cruz",
    studentNumber: "2024-001",
    course: "BSIT",
    yearLevel: "2",
    isProfileComplete: true,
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
    ...overrides,
  };
}

function makeUser(overrides: Partial<FixtureUser> = {}): FixtureUser {
  return {
    id: "user_1",
    name: "Juan Dela Cruz",
    email: "juan@example.com",
    emailVerified: true,
    role: "user",
    banned: false,
    banReason: null,
    banExpires: null,
    createdAt: new Date("2026-01-15T00:00:00.000Z"),
    twoFactorEnabled: true,
    studentProfile: makeProfile(),
    documentRequests: [
      {
        id: "req_1",
        referenceNumber: "OCC-2026-0001",
        status: "Pending",
        createdAt: new Date("2026-02-01T00:00:00.000Z"),
      },
    ],
    ...overrides,
  };
}

function makeStudentRow(): FixtureUser {
  return makeUser();
}

function makeStaffRow(
  id: string,
  role: string,
  profileId: string,
  fullName: string,
  studentNumber: string,
  email: string,
): FixtureUser {
  return makeUser({
    id,
    name: fullName,
    email,
    role,
    studentProfile: makeProfile({
      id: profileId,
      fullName,
      studentNumber,
      contactEmail: email,
    }),
    documentRequests: [],
  });
}

function makeRegularRow(): FixtureUser {
  return makeUser({
    id: "user_2",
    name: "Regular Person",
    email: "regular@example.com",
    role: null,
    studentProfile: null,
    documentRequests: [],
  });
}

function standardDb(): FixtureUser[] {
  return [
    makeStaffRow(
      "admin_1",
      "admin",
      "profile_admin1",
      "Admin Self",
      "STAFF-001",
      "admin@example.com",
    ),
    makeStaffRow(
      "admin_2",
      "admin",
      "profile_admin2",
      "Staff Admin",
      "STAFF-002",
      "admin2@example.com",
    ),
    makeStaffRow(
      "super_1",
      "superadmin",
      "profile_super1",
      "Staff Super",
      "STAFF-003",
      "super@example.com",
    ),
    makeStaffRow(
      "user_4",
      "owner",
      "profile_unknown",
      "Unknown Owner",
      "UNKNOWN-004",
      "owner@example.com",
    ),
    makeStudentRow(),
    makeRegularRow(),
  ];
}

let dbUsers: FixtureUser[] = [];

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof Date)
  );
}

function matchesWhere(
  record: Record<string, unknown> | null | undefined,
  where: Record<string, unknown> | undefined,
): boolean {
  if (!where || Object.keys(where).length === 0) return true;
  if (record == null) return false;
  return Object.entries(where).every(([key, cond]) => {
    if (key === "AND") {
      return (
        Array.isArray(cond) &&
        cond.every((c) => matchesWhere(record, c as Record<string, unknown>))
      );
    }
    if (key === "OR") {
      return (
        Array.isArray(cond) &&
        cond.some((c) => matchesWhere(record, c as Record<string, unknown>))
      );
    }
    if (key === "NOT") {
      return !matchesWhere(record, cond as Record<string, unknown>);
    }
    const value = record[key];
    if (cond === null) return value === null || value === undefined;
    if (typeof cond !== "object" || cond instanceof Date) return value === cond;
    if (Array.isArray(cond)) return cond.includes(value);
    const c = cond as Record<string, unknown>;
    if ("contains" in c) {
      return (
        typeof value === "string" &&
        value.toLowerCase().includes(String(c.contains).toLowerCase())
      );
    }
    if ("isNot" in c) {
      if (c.isNot === null) return value !== null && value !== undefined;
      return value !== c.isNot;
    }
    if ("is" in c) {
      if (c.is === null) return value === null || value === undefined;
      if (!isRecord(value)) return false;
      return matchesWhere(value, c.is as Record<string, unknown>);
    }
    if ("not" in c) return value !== c.not;
    if ("gt" in c || "gte" in c || "lt" in c || "lte" in c) {
      const time =
        value instanceof Date ? value.getTime() : new Date(String(value)).getTime();
      if ("gt" in c)
        return time > new Date(String(c.gt)).getTime();
      if ("gte" in c)
        return time >= new Date(String(c.gte)).getTime();
      if ("lt" in c)
        return time < new Date(String(c.lt)).getTime();
      return time <= new Date(String(c.lte)).getTime();
    }
    if ("equals" in c) return value === c.equals;
    if (isRecord(value)) return matchesWhere(value, c);
    return false;
  });
}

function asRecord(value: unknown): Record<string, unknown> {
  return value as Record<string, unknown>;
}

function profileRecords(): Record<string, unknown>[] {
  return dbUsers.flatMap((user) =>
    user.studentProfile
      ? [
          asRecord({
            ...user.studentProfile,
            userId: user.id,
            user,
          }),
        ]
      : [],
  );
}

function setActor(role: AppRole, id = "admin_1") {
  requireAccountManagerMock.mockResolvedValue({ id, role });
}

beforeEach(() => {
  vi.clearAllMocks();
  setActor("admin");
  dbUsers = standardDb();

  userFindMany.mockImplementation(async (args: Record<string, unknown>) => {
    let rows = dbUsers.filter((u) =>
      matchesWhere(asRecord(u), args.where as Record<string, unknown>),
    );
    const orderBy = args.orderBy as Record<string, unknown> | undefined;
    if (orderBy?.createdAt === "asc") {
      rows = [...rows].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    } else if (orderBy?.createdAt === "desc") {
      rows = [...rows].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    } else if (orderBy?.name === "asc") {
      rows = [...rows].sort((a, b) => a.name.localeCompare(b.name));
    } else if (orderBy?.name === "desc") {
      rows = [...rows].sort((a, b) => b.name.localeCompare(a.name));
    }
    const skip = typeof args.skip === "number" ? args.skip : 0;
    const take = typeof args.take === "number" ? args.take : rows.length;
    return rows.slice(skip, skip + take);
  });
  userCount.mockImplementation(async (args: Record<string, unknown>) =>
    dbUsers.filter((u) =>
      matchesWhere(asRecord(u), args?.where as Record<string, unknown>),
    ).length,
  );
  userFindFirst.mockImplementation(async (args: Record<string, unknown>) =>
    dbUsers.find((u) =>
      matchesWhere(asRecord(u), args?.where as Record<string, unknown>),
    ) ?? null,
  );
  userFindUnique.mockImplementation(async (args: Record<string, unknown>) =>
    dbUsers.find((u) =>
      matchesWhere(asRecord(u), args?.where as Record<string, unknown>),
    ) ?? null,
  );
  studentProfileFindFirst.mockImplementation(
    async (args: Record<string, unknown>) =>
      profileRecords().find((p) =>
        matchesWhere(p, args?.where as Record<string, unknown>),
      ) ?? null,
  );
  studentProfileFindUnique.mockImplementation(
    async (args: Record<string, unknown>) =>
      profileRecords().find((p) =>
        matchesWhere(p, args?.where as Record<string, unknown>),
      ) ?? null,
  );
  documentRequestCount.mockImplementation(
    async (args: { where?: { status?: string; payment?: unknown } }) => {
      if (args?.where?.status === "Completed") return 1;
      if (args?.where?.payment) return 2;
      return 4;
    },
  );
  appointmentCount.mockResolvedValue(2);
  paymentCount.mockResolvedValue(3);
});

describe("listAccounts", () => {
  it("lists with student-number search, pagination, and mapped types", async () => {
    const result = await listAccounts({
      search: "2024-001",
      page: 2,
      pageSize: 25,
    });

    expect(userFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 25, take: 25 }),
    );
    expect(JSON.stringify(userFindMany.mock.calls[0][0].where)).toContain(
      "studentNumber",
    );
    // page 2 of a 1-row scoped result is empty, but totals stay scoped
    expect(result.total).toBe(1);
    expect(result.page).toBe(2);
    expect(result.pageSize).toBe(25);
    // Temporary transport field for the pre-Task-4 UI: never a staff-wide count.
    expect(result.adminCount).toBe(0);
    expect(userCount).not.toHaveBeenCalledWith({ where: { role: "admin" } });
    // total uses the exact same scoped where as findMany
    expect(userCount.mock.calls[0][0].where).toEqual(
      userFindMany.mock.calls[0][0].where,
    );
  });

  it("maps a student row on page 1", async () => {
    const result = await listAccounts({ search: "2024-001", page: 1, pageSize: 25 });
    expect(result.accounts[0].type).toBe("Student");
    expect(result.accounts[0].createdAt).toBe("2026-01-15T00:00:00.000Z");
    expect(result.accounts[0].banExpires).toBeNull();
    expect(result.accounts[0].isBanned).toBe(false);
    expect(result.accounts[0].studentProfile).toEqual(
      expect.objectContaining({ studentNumber: "2024-001" }),
    );
    expect(userFindMany.mock.calls[0][0].orderBy).toEqual({
      createdAt: "desc",
    });
  });

  it("clamps page and pageSize", async () => {
    const result = await listAccounts({ page: 0, pageSize: 500 });
    expect(userFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 100 }),
    );
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(100);
  });

  it("defaults to page 1 and pageSize 25", async () => {
    await listAccounts();
    expect(userFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 25 }),
    );
  });

  it("requires an account-manager session before querying", async () => {
    requireAccountManagerMock.mockRejectedValue(new Error("Unauthorized"));
    await expect(listAccounts()).rejects.toThrow("Unauthorized");
    expect(userFindMany).not.toHaveBeenCalled();
  });

  it("intersects an admin's visibility with rows and totals", async () => {
    await listAccounts({ role: "admin" });
    const where = userFindMany.mock.calls[0][0].where;
    expect(JSON.stringify(where)).toContain('"not":"admin_1"');
    expect(JSON.stringify(where)).toContain('"role":"user"');
    expect(JSON.stringify(where)).toContain('"role":null');
    expect(JSON.stringify(where)).toContain('"role":""');
    expect(userCount.mock.calls[0][0].where).toEqual(where);
  });

  it.each([
    ["crafted role=admin", { role: "admin" } as const],
    ["crafted role=superadmin", { role: "superadmin" } as const],
    ["legacy type=admin", { type: "admin" } as const],
  ])("admin scope cannot be expanded by %s", async (_label, query) => {
    const result = await listAccounts(query);
    expect(result.accounts).toEqual([]);
    expect(result.total).toBe(0);
  });

  it("admin search cannot reach staff profiles or the acting admin", async () => {
    for (const term of ["STAFF-002", "Staff Admin", "admin2@example.com", "STAFF-003", "STAFF-001", "Admin Self"]) {
      const result = await listAccounts({ search: term });
      expect(result.accounts).toEqual([]);
      expect(result.total).toBe(0);
    }
  });

  it("admin sees ordinary users, including a regular user without a profile", async () => {
    const result = await listAccounts({ search: "regular@example.com" });
    expect(result.accounts.map((a) => a.id)).toEqual(["user_2"]);
    expect(result.accounts[0].type).toBe("Regular user");
    expect(result.accounts[0].studentProfile).toBeNull();

    const regular = await listAccounts({ role: "regular" });
    expect(regular.accounts.map((a) => a.id).sort()).toEqual(["user_1", "user_2"]);
    expect(regular.total).toBe(2);
  });

  it("admin profile=has includes students but excludes staff with profiles", async () => {
    const result = await listAccounts({ profile: "has" });
    expect(result.accounts.map((a) => a.id)).toEqual(["user_1"]);
  });

  it("superadmin sees everyone, including self, staff, and unknown roles", async () => {
    setActor("superadmin", "super_1");
    const result = await listAccounts();
    expect(result.accounts.map((a) => a.id).sort()).toEqual(
      dbUsers.map((u) => u.id).sort(),
    );
    expect(result.total).toBe(dbUsers.length);
    expect(result.accounts.find((a) => a.id === "super_1")?.type).toBe(
      "Superadmin",
    );
    expect(result.adminCount).toBe(0);
    expect(userCount).not.toHaveBeenCalledWith({ where: { role: "admin" } });
  });

  it.each([
    ["role=superadmin", { role: "superadmin" } as const, ["super_1"]],
    ["role=admin", { role: "admin" } as const, ["admin_1", "admin_2"]],
    ["legacy type=admin", { type: "admin" } as const, ["admin_1", "admin_2"]],
  ])("superadmin may filter by %s", async (_label, query, expected) => {
    setActor("superadmin", "super_1");
    const result = await listAccounts(query);
    expect(result.accounts.map((a) => a.id).sort()).toEqual([...expected].sort());
  });

  it("superadmin search can reach a staff profile", async () => {
    setActor("superadmin", "super_1");
    const result = await listAccounts({ search: "STAFF-002" });
    expect(result.accounts.map((a) => a.id)).toEqual(["admin_2"]);
  });

  it("listAccounts honours name sorting", async () => {
    await listAccounts({ sort: "nameAsc" });
    expect(userFindMany.mock.calls[0][0].orderBy).toEqual({ name: "asc" });
  });
});

describe("getAccountDetail", () => {
  it("returns null for a missing account and runs no counts", async () => {
    expect(await getAccountDetail("missing")).toBeNull();
    expect(userCount).not.toHaveBeenCalled();
    expect(documentRequestCount).not.toHaveBeenCalled();
  });

  it("returns an ordinary student with server-derived admin capabilities", async () => {
    const result = await getAccountDetail("user_1");

    expect(result).not.toBeNull();
    expect(result?.type).toBe("Student");
    expect(result?.createdAt).toBe("2026-01-15T00:00:00.000Z");
    expect(result?.twoFactorEnabled).toBe(true);
    expect(result?.adminCount).toBe(0);
    expect(userCount).not.toHaveBeenCalledWith({ where: { role: "admin" } });
    expect(result?.capabilities).toEqual({
      view: true,
      create: true,
      ban: true,
      unban: true,
      revoke: true,
      impersonate: true,
      setRole: false,
      delete: false,
    });
    expect(result?.requests).toEqual([
      {
        id: "req_1",
        referenceNumber: "OCC-2026-0001",
        status: "Pending",
        createdAt: "2026-02-01T00:00:00.000Z",
      },
    ]);
    const select = userFindFirst.mock.calls[0][0].select;
    expect(select.documentRequests).toEqual(
      expect.objectContaining({
        take: 10,
        orderBy: { createdAt: "desc" },
      }),
    );
    const where = userFindFirst.mock.calls[0][0].where;
    expect(JSON.stringify(where)).toContain('"id":"user_1"');
    expect(JSON.stringify(where)).toContain('"not":"admin_1"');
    expect(result?.deletionImpact).toEqual({
      requestCount: 4,
      paidRequestCount: 2,
      completedRequestCount: 1,
      appointmentCount: 2,
      paymentCount: 3,
    });
    expect(result?.missingProfileFields).toEqual([]);
  });

  it("admin cannot impersonate a regular user without a profile (capability)", async () => {
    const result = await getAccountDetail("user_2");
    expect(result?.capabilities.impersonate).toBe(false);
    expect(result?.capabilities.view).toBe(true);
    expect(result?.capabilities.ban).toBe(true);
    expect(result?.capabilities.setRole).toBe(false);
    expect(result?.capabilities.delete).toBe(false);
  });

  it.each([
    ["another admin", "admin_2"],
    ["a superadmin", "super_1"],
    ["the acting admin", "admin_1"],
    ["an unknown-role account", "user_4"],
  ])("admin detail hides %s before any counts", async (_label, id) => {
    expect(await getAccountDetail(id)).toBeNull();
    expect(documentRequestCount).not.toHaveBeenCalled();
    expect(appointmentCount).not.toHaveBeenCalled();
    expect(paymentCount).not.toHaveBeenCalled();
    expect(userCount).not.toHaveBeenCalled();
  });

  it("superadmin detail for an admin grants role/delete but not impersonation", async () => {
    setActor("superadmin", "super_1");
    const result = await getAccountDetail("admin_2");
    expect(result?.type).toBe("Admin");
    expect(result?.capabilities).toEqual({
      view: true,
      create: true,
      ban: true,
      unban: true,
      revoke: true,
      impersonate: false,
      setRole: true,
      delete: true,
    });
  });

  it("superadmin detail for an unknown-role account is read-only", async () => {
    setActor("superadmin", "super_1");
    const result = await getAccountDetail("user_4");
    expect(result).not.toBeNull();
    expect(result?.capabilities).toEqual({
      view: true,
      create: false,
      ban: false,
      unban: false,
      revoke: false,
      impersonate: false,
      setRole: false,
      delete: false,
    });
  });

  it("superadmin can view their own account but cannot mutate it", async () => {
    setActor("superadmin", "super_1");
    const result = await getAccountDetail("super_1");
    expect(result?.type).toBe("Superadmin");
    expect(result?.capabilities.view).toBe(true);
    expect(result?.capabilities.ban).toBe(false);
    expect(result?.capabilities.setRole).toBe(false);
    expect(result?.capabilities.delete).toBe(false);
  });

  it("diagnoses missing fields for an incomplete profile (new F4)", async () => {
    const row = makeStudentRow();
    dbUsers = [
      ...dbUsers.filter((u) => u.id !== "user_1"),
      {
        ...row,
        studentProfile: {
          ...row.studentProfile!,
          isProfileComplete: false,
          phoneNumber: "123",
        },
      },
    ];
    const result = await getAccountDetail("user_1");
    expect(result?.missingProfileFields).toEqual(["Phone number"]);
    expect(result?.onboardingProfile?.phoneNumber).toBe("123");
    expect(result?.onboardingProfile?.firstName).toBe("Juan");
  });
});

describe("resolveStudentProfileUserId", () => {
  it("maps an ordinary student's profile id to user id, scoped by visibility", async () => {
    expect(await resolveStudentProfileUserId("profile_1")).toBe("user_1");
    const where = studentProfileFindFirst.mock.calls[0][0].where;
    expect(JSON.stringify(where)).toContain('"id":"profile_1"');
    expect(JSON.stringify(where)).toContain('"not":"admin_1"');
    expect(JSON.stringify(where)).toContain('"role":"user"');
  });

  it.each([
    ["another admin's", "profile_admin2"],
    ["a superadmin's", "profile_super1"],
    ["the acting admin's own", "profile_admin1"],
    ["an unknown-role account's", "profile_unknown"],
  ])("hides %s profile from an admin", async (_label, profileId) => {
    expect(await resolveStudentProfileUserId(profileId)).toBeNull();
  });

  it("returns null for a missing profile", async () => {
    expect(await resolveStudentProfileUserId("missing")).toBeNull();
  });

  it("superadmin resolves staff and student profiles", async () => {
    setActor("superadmin", "super_1");
    expect(await resolveStudentProfileUserId("profile_admin2")).toBe("admin_2");
    expect(await resolveStudentProfileUserId("profile_1")).toBe("user_1");
    expect(await resolveStudentProfileUserId("profile_super1")).toBe("super_1");
  });
});
