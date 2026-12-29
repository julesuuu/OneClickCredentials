import { beforeEach, expect, it, vi } from "vitest";
import { getTransactionPage } from "./transaction-page";

const query = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ default: { $queryRaw: query } }));

beforeEach(() => {
  query.mockReset().mockResolvedValue([]);
});

it.each([undefined, "0", "-2", "1.5", "1e6", "999999999999", ["2", "3"]])(
  "falls back to the first page for %j",
  async (value) => {
    expect(await getTransactionPage("student", value)).toEqual({
      requests: [], hasNext: false, page: 1,
    });
    expect(query).toHaveBeenCalledWith(expect.anything(), "student", 11, 0);
  },
);

it("binds the student and offset and excludes the lookahead row", async () => {
  const rows = Array.from({ length: 11 }, (_, id) => ({ id, appointment: null }));
  query.mockResolvedValue(rows);
  const result = await getTransactionPage("student", "3");
  expect(query).toHaveBeenCalledWith(expect.anything(), "student", 11, 20);
  expect(result).toEqual({ requests: rows.slice(0, 10), hasNext: true, page: 3 });
});

it("fetches checkout attempt fields so the tracker can gate cancellation", async () => {
  const payment = {
    amount: 300,
    status: "Pending",
    channel: "GCASH",
    failureReason: null,
    currentAttemptId: "attempt-1",
    providerCheckoutId: "cs_1",
    currentAttempt: { state: "ACTIVE" },
  };
  query.mockResolvedValue([{ id: "r1", appointment: null, pickupDate: null, payment }]);
  const result = await getTransactionPage("student");
  const sql = (query.mock.calls[0][0] as string[]).join("");
  expect(sql).toContain('"currentAttemptId"');
  expect(sql).toContain('"providerCheckoutId"');
  expect(sql).toContain("checkoutAttempt");
  expect(result.requests[0].payment).toMatchObject({
    currentAttemptId: "attempt-1",
    providerCheckoutId: "cs_1",
    currentAttempt: { state: "ACTIVE" },
  });
});

it("keeps a full final page and preserves pickup dates as Dates", async () => {
  const pickupDate = new Date("2026-12-21T00:00:00Z");
  const pickupUpdatedAt = new Date("2026-12-20T08:11:45.321Z");
  const appointment = { id: "pickup", timeSlot: "AM", status: "Scheduled" };
  query.mockResolvedValue(Array(10).fill({ appointment, pickupDate, pickupUpdatedAt }));
  const result = await getTransactionPage("student", "2");
  expect(result.hasNext).toBe(false);
  expect(result.requests).toHaveLength(10);
  expect(result.requests[0].appointment).toEqual({
    ...appointment, date: pickupDate, updatedAt: pickupUpdatedAt,
  });
});
