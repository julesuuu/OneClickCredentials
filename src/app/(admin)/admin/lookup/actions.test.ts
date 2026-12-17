import { beforeEach, expect, it, vi } from "vitest";
import { requireAdmin } from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import {
  getLookupAppointment,
  getLookupAppointmentsForUser,
  getLookupRequestsForUser,
  searchAdminWorkspace,
} from "./actions";

vi.mock("@/lib/auth-guards", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  default: {
    studentProfile: { findMany: vi.fn() },
    documentRequest: { findMany: vi.fn() },
    appointment: { findMany: vi.fn(), findFirst: vi.fn() },
  },
}));

const adminSession = {
  user: { id: "admin_1", email: "admin@example.com", role: "admin" },
  session: { id: "session_1", impersonatedBy: null },
} as unknown as Awaited<ReturnType<typeof requireAdmin>>;

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireAdmin).mockResolvedValue(adminSession);
});

it("does not query records for a blank or unauthorized search", async () => {
  expect(await searchAdminWorkspace(" ")).toEqual([]);
  vi.mocked(requireAdmin).mockRejectedValueOnce(new Error("Forbidden"));
  await expect(searchAdminWorkspace("Alex")).rejects.toThrow("Forbidden");
  expect(prisma.studentProfile.findMany).not.toHaveBeenCalled();
  expect(prisma.documentRequest.findMany).not.toHaveBeenCalled();
  expect(prisma.appointment.findMany).not.toHaveBeenCalled();
});

it("scopes student results to ordinary users while preserving request search", async () => {
  vi.mocked(prisma.studentProfile.findMany).mockResolvedValueOnce([]);
  vi.mocked(prisma.documentRequest.findMany).mockResolvedValueOnce([]);
  vi.mocked(prisma.appointment.findMany).mockResolvedValueOnce([]);

  await searchAdminWorkspace("Alex");

  // Same ordinary-user scope as account visibility: legacy null/"" roles count
  // as ordinary, staff (admin/superadmin) and unknown roles are excluded, and
  // the acting admin is excluded explicitly.
  expect(prisma.studentProfile.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: expect.objectContaining({
        user: {
          id: { not: "admin_1" },
          OR: [{ role: "user" }, { role: null }, { role: "" }],
        },
      }),
    }),
  );
  const studentWhere = (vi.mocked(prisma.studentProfile.findMany).mock
    .calls[0]?.[0]?.where ?? {}) as Record<string, unknown>;
  expect(JSON.stringify(studentWhere)).toContain("fullName");
  expect(JSON.stringify(studentWhere)).toContain("Alex");

  expect(prisma.documentRequest.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { referenceNumber: { contains: "Alex", mode: "insensitive" } },
    }),
  );
});

it("distinguishes same-name students even when neither has requests", async () => {
  vi.mocked(prisma.studentProfile.findMany).mockImplementationOnce(
    vi.fn().mockResolvedValue([
      { id: "a", fullName: "Alex", studentNumber: "10", userId: "user_a" },
      { id: "b", fullName: "Alex", studentNumber: "20", userId: "user_b" },
    ]),
  );
  vi.mocked(prisma.documentRequest.findMany).mockResolvedValueOnce([]);
  vi.mocked(prisma.appointment.findMany).mockResolvedValueOnce([]);
  expect(await searchAdminWorkspace(" Alex ")).toEqual([
    { kind: "student", id: "a", label: "Alex", description: "10", userId: "user_a" },
    { kind: "student", id: "b", label: "Alex", description: "20", userId: "user_b" },
  ]);
});

it("returns request hits with the owning userId for the lookup card", async () => {
  vi.mocked(prisma.studentProfile.findMany).mockResolvedValueOnce([]);
  vi.mocked(prisma.documentRequest.findMany).mockResolvedValueOnce([
    {
      id: "r1",
      referenceNumber: "REQ-1",
      status: "Pending",
      userId: "u1",
    } as never,
  ]);
  vi.mocked(prisma.appointment.findMany).mockResolvedValueOnce([]);
  expect(await searchAdminWorkspace("REQ-1")).toEqual([
    {
      kind: "request",
      id: "r1",
      label: "REQ-1",
      description: "Pending",
      userId: "u1",
    },
  ]);
});

it("returns appointment hits with fallback student labels and owning userId", async () => {
  const date = new Date("2026-12-18T00:00:00Z");
  vi.mocked(prisma.studentProfile.findMany).mockResolvedValueOnce([]);
  vi.mocked(prisma.documentRequest.findMany).mockResolvedValueOnce([]);
  vi.mocked(prisma.appointment.findMany).mockResolvedValueOnce([
    {
      id: "a1",
      date,
      timeSlot: "AM",
      status: "Scheduled",
      documentRequest: {
        referenceNumber: "REQ-1",
        user: {
          id: "u1",
          name: "Juan",
          email: "j@x.com",
          studentProfile: { fullName: "Juan Dela Cruz" },
        },
      },
    },
    {
      id: "a2",
      date,
      timeSlot: "PM",
      status: "Scheduled",
      documentRequest: {
        referenceNumber: "REQ-2",
        user: {
          id: "u2",
          name: "Maria",
          email: "m@x.com",
          studentProfile: null,
        },
      },
    },
    {
      id: "a3",
      date,
      timeSlot: "AM",
      status: "Cancelled",
      documentRequest: {
        referenceNumber: "REQ-3",
        user: {
          id: "u3",
          name: null,
          email: "x@x.com",
          studentProfile: null,
        },
      },
    },
  ] as never);
  const results = await searchAdminWorkspace("Juan");
  expect(results.map((r) => [r.kind, r.label, r.userId])).toEqual([
    ["appointment", "Juan Dela Cruz", "u1"],
    ["appointment", "Maria", "u2"],
    ["appointment", "x@x.com", "u3"],
  ]);
  expect(results[0]?.description).toBe("Dec 18, 2026 · AM · Scheduled");
  const where = JSON.stringify(
    vi.mocked(prisma.appointment.findMany).mock.calls[0]?.[0]?.where,
  );
  expect(where).toContain("referenceNumber");
  expect(where).toContain("fullName");
  expect(where).toContain("studentNumber");
  expect(prisma.appointment.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        documentRequest: {
          is: {
            OR: expect.arrayContaining([
              {
                user: {
                  name: { contains: "Juan", mode: "insensitive" },
                  studentProfile: { is: null },
                },
              },
            ]),
          },
        },
      },
    }),
  );
});

it("trims and caps the search term at 160 characters", async () => {
  vi.mocked(prisma.studentProfile.findMany).mockResolvedValueOnce([]);
  vi.mocked(prisma.documentRequest.findMany).mockResolvedValueOnce([]);
  vi.mocked(prisma.appointment.findMany).mockResolvedValueOnce([]);
  await searchAdminWorkspace(`  ${"a".repeat(200)}  `);
  expect(prisma.documentRequest.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        referenceNumber: { contains: "a".repeat(160), mode: "insensitive" },
      },
    }),
  );
});

it("returns a user's lookup requests and appointments scoped by userId", async () => {
  vi.mocked(prisma.documentRequest.findMany).mockResolvedValueOnce([
    {
      id: "r1",
      referenceNumber: "REQ-1",
      status: "Pending",
      createdAt: new Date("2026-12-01T00:00:00Z"),
    },
  ] as never);
  expect(await getLookupRequestsForUser("u1")).toEqual({ items: [
    {
      id: "r1",
      referenceNumber: "REQ-1",
      status: "Pending",
      createdAt: "2026-12-01T00:00:00.000Z",
    },
  ], nextCursor: null });
  expect(prisma.documentRequest.findMany).toHaveBeenLastCalledWith(
    expect.objectContaining({
      where: { userId: "u1" },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 21,
    }),
  );

  vi.mocked(prisma.appointment.findMany).mockResolvedValueOnce([]);
  expect(await getLookupAppointmentsForUser("u1", "a20")).toEqual({
    items: [],
    nextCursor: null,
  });
  expect(prisma.appointment.findMany).toHaveBeenLastCalledWith(
    expect.objectContaining({
      where: { documentRequest: { is: { userId: "u1" } } },
      orderBy: [{ date: "desc" }, { timeSlot: "asc" }, { id: "desc" }],
      take: 21,
      cursor: { id: "a20" },
      skip: 1,
    }),
  );

  await getLookupRequestsForUser("  ");
  await getLookupAppointmentsForUser("");
  expect(prisma.documentRequest.findMany).toHaveBeenCalledTimes(1);
  expect(prisma.appointment.findMany).toHaveBeenCalledTimes(1);
});

it("returns a continuation cursor without including the lookahead row", async () => {
  vi.mocked(prisma.documentRequest.findMany).mockResolvedValueOnce(
    Array.from({ length: 21 }, (_, index) => ({
      id: `r${index + 1}`,
      referenceNumber: `REQ-${index + 1}`,
      status: "Pending",
      createdAt: new Date("2026-12-01T00:00:00Z"),
    })) as never,
  );
  const page = await getLookupRequestsForUser("u1");
  expect(page.items).toHaveLength(20);
  expect(page.nextCursor).toBe("r20");
});

it("loads an appointment directly within its owner scope even if it is outside the current page", async () => {
  vi.mocked(prisma.appointment.findFirst).mockResolvedValueOnce(null);
  expect(await getLookupAppointment("u1", "old-appointment")).toBeNull();
  expect(prisma.appointment.findFirst).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { id: "old-appointment", documentRequest: { is: { userId: "u1" } } },
    }),
  );
  expect(prisma.appointment.findMany).not.toHaveBeenCalled();
});
