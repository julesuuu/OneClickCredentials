import { expect, it, vi } from "vitest";
import { getTransactionCount } from "./request-counts";

const { findMany } = vi.hoisted(() => ({ findMany: vi.fn() }));

vi.mock("@/lib/prisma", () => ({
  default: { documentRequest: { findMany } },
}));

it("scopes both signals to the student and excludes cash due at pickup", async () => {
  findMany.mockResolvedValueOnce([
    { status: "Pending", payment: { status: "Pending", channel: "CASH" } },
    { status: "Pending", payment: { status: "Pending", channel: null } },
    { status: "Processing", payment: { status: "Failed", channel: "ONLINE" } },
  ]);
  expect(await getTransactionCount("student")).toBe(2);
  expect(findMany.mock.calls[0][0].where).toMatchObject({ userId: "student" });
});

it("counts each ready request once even when payment is also due", async () => {
  findMany.mockResolvedValueOnce([
    { status: "Ready", payment: { status: "Pending", channel: null } },
    { status: "Ready", payment: { status: "Paid", channel: "ONLINE" } },
  ]);
  expect(await getTransactionCount("student")).toBe(2);
});

it("returns zero when nothing needs attention", async () => {
  findMany.mockResolvedValueOnce([]);
  expect(await getTransactionCount("other")).toBe(0);
});
