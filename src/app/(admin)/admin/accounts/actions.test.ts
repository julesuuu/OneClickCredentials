import { beforeEach, describe, expect, it, vi } from "vitest";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guards";
import {
  getAccountDetail,
  listAccounts,
  resolveStudentProfileUserId,
} from "./actions";

vi.mock("@/lib/auth-guards", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  default: {
    user: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
    },
    studentProfile: { findUnique: vi.fn() },
    documentRequest: { count: vi.fn() },
    appointment: { count: vi.fn() },
    payment: { count: vi.fn() },
  },
}));

const requireAdminMock = requireAdmin as unknown as ReturnType<typeof vi.fn>;
const userFindMany = prisma.user.findMany as unknown as ReturnType<
  typeof vi.fn
>;
const userCount = prisma.user.count as unknown as ReturnType<typeof vi.fn>;
const userFindUnique = prisma.user.findUnique as unknown as ReturnType<
  typeof vi.fn
>;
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

function makeStudentRow() {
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
    studentProfile: {
      id: "profile_1",
      fullName: "Juan Dela Cruz",
      studentNumber: "2024-001",
      course: "BSIT",
      yearLevel: "2",
      isProfileComplete: true,
    },
    documentRequests: [
      {
        id: "req_1",
        referenceNumber: "OCC-2026-0001",
        status: "Pending",
        createdAt: new Date("2026-02-01T00:00:00.000Z"),
      },
    ],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  requireAdminMock.mockResolvedValue({
    user: { id: "admin_1", email: "admin@example.com", role: "admin" },
  });
  userCount.mockImplementation(async (args: { where?: { role?: string } }) =>
    args?.where?.role === "admin" ? 2 : 1,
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
    userFindMany.mockResolvedValue([makeStudentRow()]);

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
    expect(result.accounts[0].type).toBe("Student");
    expect(result.adminCount).toBe(2);
    expect(result.total).toBe(1);
    expect(result.page).toBe(2);
    expect(result.pageSize).toBe(25);
    expect(result.accounts[0].createdAt).toBe("2026-01-15T00:00:00.000Z");
    expect(result.accounts[0].banExpires).toBeNull();
    expect(result.accounts[0].isBanned).toBe(false);
    expect(result.accounts[0].studentProfile).toEqual(
      expect.objectContaining({ studentNumber: "2024-001" }),
    );
    expect(userFindMany.mock.calls[0][0].orderBy).toEqual({
      createdAt: "desc",
    });
    // total uses same where as findMany; adminCount is unfiltered by the query
    expect(userCount).toHaveBeenCalledWith({
      where: userFindMany.mock.calls[0][0].where,
    });
    expect(userCount).toHaveBeenCalledWith({ where: { role: "admin" } });
  });

  it("clamps page and pageSize", async () => {
    userFindMany.mockResolvedValue([]);

    const result = await listAccounts({ page: 0, pageSize: 500 });

    expect(userFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 100 }),
    );
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(100);
  });

  it("defaults to page 1 and pageSize 25", async () => {
    userFindMany.mockResolvedValue([]);

    const result = await listAccounts();

    expect(userFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 25 }),
    );
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(25);
  });

  it("requires an admin session before querying", async () => {
    requireAdminMock.mockRejectedValue(new Error("Unauthorized"));

    await expect(listAccounts()).rejects.toThrow("Unauthorized");
    expect(userFindMany).not.toHaveBeenCalled();
  });
});

describe("getAccountDetail", () => {
  it("getAccountDetail returns null for a missing account", async () => {
    userFindUnique.mockResolvedValue(null);

    expect(await getAccountDetail("missing")).toBeNull();
  });

  it("returns the account with twoFactorEnabled, adminCount, and recent requests", async () => {
    userFindUnique.mockResolvedValue(makeStudentRow());

    const result = await getAccountDetail("user_1");

    expect(requireAdminMock).toHaveBeenCalled();
    expect(userFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "user_1" } }),
    );
    expect(result).not.toBeNull();
    expect(result?.type).toBe("Student");
    expect(result?.createdAt).toBe("2026-01-15T00:00:00.000Z");
    expect(result?.twoFactorEnabled).toBe(true);
    expect(result?.adminCount).toBe(2);
    expect(result?.requests).toEqual([
      {
        id: "req_1",
        referenceNumber: "OCC-2026-0001",
        status: "Pending",
        createdAt: "2026-02-01T00:00:00.000Z",
      },
    ]);
    const select = userFindUnique.mock.calls[0][0].select;
    expect(select.documentRequests).toEqual(
      expect.objectContaining({
        take: 10,
        orderBy: { createdAt: "desc" },
      }),
    );
    expect(userCount).toHaveBeenCalledWith({ where: { role: "admin" } });
    expect(result?.deletionImpact).toEqual({
      requestCount: 4,
      paidRequestCount: 2,
      completedRequestCount: 1,
      appointmentCount: 2,
      paymentCount: 3,
    });
    expect(result?.missingProfileFields).toEqual([]);
  });

  it("diagnoses missing fields for an incomplete profile (new F4)", async () => {
    const row = makeStudentRow();
    userFindUnique.mockResolvedValue({
      ...row,
      studentProfile: {
        ...row.studentProfile,
        isProfileComplete: false,
        firstName: "Juan",
        middleName: "Santos",
        lastName: "Dela Cruz",
        citizenship: "Filipino",
        civilStatus: "SINGLE",
        address: "Manila",
        contactEmail: "juan@example.com",
        gender: "MALE",
        birthDate: new Date("2004-01-01"),
        phoneNumber: "123",
      },
    });

    const result = await getAccountDetail("user_1");

    expect(result?.missingProfileFields).toEqual(["Phone number"]);
    expect(result?.onboardingProfile?.phoneNumber).toBe("123");
    expect(result?.onboardingProfile?.firstName).toBe("Juan");
  });

  it("listAccounts honours name sorting", async () => {
    userFindMany.mockResolvedValue([]);
    await listAccounts({ sort: "nameAsc" });
    expect(userFindMany.mock.calls[0][0].orderBy).toEqual({ name: "asc" });
  });
});

describe("resolveStudentProfileUserId", () => {
  it("resolveStudentProfileUserId maps profile id to user id", async () => {
    studentProfileFindUnique.mockResolvedValue({ userId: "user_9" });

    expect(await resolveStudentProfileUserId("profile_9")).toBe("user_9");
    expect(studentProfileFindUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "profile_9" } }),
    );
  });

  it("returns null for a missing profile", async () => {
    studentProfileFindUnique.mockResolvedValue(null);

    expect(await resolveStudentProfileUserId("missing")).toBeNull();
  });
});
