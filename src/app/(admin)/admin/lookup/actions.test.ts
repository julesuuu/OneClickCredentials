import { beforeEach, expect, it, vi } from "vitest";
import { requireAdmin } from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import { searchAdminWorkspace } from "./actions";

vi.mock("@/lib/auth-guards", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  default: {
    studentProfile: { findMany: vi.fn() },
    documentRequest: { findMany: vi.fn() },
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
});

it("scopes student results to ordinary users while preserving request search", async () => {
  vi.mocked(prisma.studentProfile.findMany).mockResolvedValueOnce([]);
  vi.mocked(prisma.documentRequest.findMany).mockResolvedValueOnce([]);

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
  expect(await searchAdminWorkspace(" Alex ")).toEqual([
    { kind: "student", id: "a", label: "Alex", description: "10", userId: "user_a" },
    { kind: "student", id: "b", label: "Alex", description: "20", userId: "user_b" },
  ]);
});
