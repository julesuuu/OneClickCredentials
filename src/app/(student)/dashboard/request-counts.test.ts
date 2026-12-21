import { expect, it, vi } from "vitest";
import { getTransactionCount } from "./request-counts";

const { count } = vi.hoisted(() => ({ count: vi.fn() }));

vi.mock("@/lib/prisma", () => ({
  default: { documentRequest: { count } },
}));

it("scopes both signals to the student and excludes cash due at pickup", async () => {
  count.mockResolvedValueOnce(2);
  expect(await getTransactionCount("student")).toBe(2);
  expect(count).toHaveBeenCalledWith({
    where: {
      userId: "student",
      status: { notIn: ["Rejected", "Cancelled", "Completed"] },
      OR: [
        { status: "Ready" },
        {
          payment: {
            status: { in: ["Pending", "Failed"] },
            OR: [
              { status: { not: "Pending" } },
              { channel: null },
              { channel: { not: "CASH" } },
            ],
          },
        },
      ],
    },
  });
});

it("counts each ready request once even when payment is also due", async () => {
  count.mockClear().mockResolvedValueOnce(2);
  expect(await getTransactionCount("student")).toBe(2);
  expect(count).toHaveBeenCalledTimes(1);
});

it("returns zero when nothing needs attention", async () => {
  count.mockResolvedValueOnce(0);
  expect(await getTransactionCount("other")).toBe(0);
});
