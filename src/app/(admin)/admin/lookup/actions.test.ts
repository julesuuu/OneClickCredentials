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
beforeEach(() => vi.resetAllMocks());

it("does not query records for a blank or unauthorized search", async () => {
  expect(await searchAdminWorkspace(" ")).toEqual([]);
  vi.mocked(requireAdmin).mockRejectedValueOnce(new Error("Forbidden"));
  await expect(searchAdminWorkspace("Alex")).rejects.toThrow("Forbidden");
  expect(prisma.studentProfile.findMany).not.toHaveBeenCalled();
  expect(prisma.documentRequest.findMany).not.toHaveBeenCalled();
});

it("distinguishes same-name students even when neither has requests", async () => {
  vi.mocked(prisma.studentProfile.findMany).mockImplementationOnce(
    vi.fn().mockResolvedValue([
      { id: "a", fullName: "Alex", studentNumber: "10" },
      { id: "b", fullName: "Alex", studentNumber: "20" },
    ]),
  );
  vi.mocked(prisma.documentRequest.findMany).mockResolvedValueOnce([]);
  expect(await searchAdminWorkspace(" Alex ")).toEqual([
    { kind: "student", id: "a", label: "Alex", description: "10" },
    { kind: "student", id: "b", label: "Alex", description: "20" },
  ]);
});
