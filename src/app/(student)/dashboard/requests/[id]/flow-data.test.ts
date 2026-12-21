import { expect, it, vi } from "vitest";
import { getRequestFlow } from "./flow-data";

const { findFirst, completion } = vi.hoisted(() => ({
  findFirst: vi.fn(),
  completion: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ default: { documentRequest: { findFirst } } }));
vi.mock("../../student-render", () => ({
  requireStudentForRender: async () => ({ user: { id: "student" } }),
  getProfileCompletion: completion,
}));

it("redirects incomplete profiles before reading requests", async () => {
  completion.mockResolvedValueOnce(false);
  await expect(getRequestFlow("r1")).rejects.toMatchObject({
    digest: expect.stringContaining("/dashboard/onboarding"),
  });
  expect(findFirst).not.toHaveBeenCalled();
});

it("limits the lookup to the current student and handles missing requests", async () => {
  completion.mockResolvedValueOnce(true);
  findFirst.mockResolvedValueOnce(null);
  expect(await getRequestFlow("r2")).toBeNull();
  expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({
    where: { id: "r2", userId: "student" },
  }));
});

it("uses the scheduled appointment from the request without another lookup", async () => {
  completion.mockResolvedValueOnce(true);
  findFirst.mockResolvedValueOnce({
    id: "r3",
    items: [],
    createdAt: new Date("2026-01-01"),
    status: "Ready",
    payment: { status: "Pending", channel: "CASH" },
    appointment: {
      id: "a1", date: new Date("2026-01-02"), timeSlot: "AM", status: "Scheduled",
    },
  });
  expect(await getRequestFlow("r3")).toMatchObject({
    steps: { payment: true, appointment: true },
    appointment: { id: "a1", date: "2026-01-02" },
  });
});
