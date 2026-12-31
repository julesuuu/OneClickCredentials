import { expect, it, vi } from "vitest";
import {
  endCheckout,
  refreshCheckout,
  getAvailableAppointmentDates,
  selectCashPayment,
} from "./flow-actions";
import { checkCheckout } from "@/lib/checkout-attempts";

const { findMany, groupBy, findFirst, findUnique, update, query } = vi.hoisted(() => ({
  query: vi.fn(),
  update: vi.fn(),
  findFirst: vi.fn(),
  findUnique: vi.fn(),
  findMany: vi.fn(),
  groupBy: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  default: {
    $transaction: vi.fn((fn) =>
      fn({ $queryRaw: query, payment: { findUnique, update } }),
    ),
    documentRequest: { findFirst },
    payment: { findUnique },
    appointmentDate: { findMany },
    appointment: { groupBy },
  },
}));
vi.mock("@/lib/auth-guards", () => ({
  requireStudent: async () => ({ user: { id: "u" } }),
}));
vi.mock("@/lib/checkout-attempts", () => ({ checkCheckout: vi.fn() }));
vi.mock("@/lib/payment-events", () => ({ recordPaymentEvent: vi.fn() }));
vi.mock("@/lib/payments", () => ({ lockPayment: vi.fn() }));
vi.mock("@/lib/xendit", () => ({}));

it("ends only the observed owned checkout", async () => {
  findFirst
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ payment: { id: "p", currentAttemptId: "a" } });
  await expect(endCheckout("r", "a")).rejects.toThrow();
  expect(checkCheckout).not.toHaveBeenCalled();
  await endCheckout("r", "a");
  expect(findFirst.mock.calls[0][0].where).toEqual({ id: "r", userId: "u" });
  expect(checkCheckout).toHaveBeenCalledWith("p", true, "a");
});
it("does not end a replacement checkout from a stale tab", async () => {
  vi.mocked(checkCheckout).mockClear();
  findFirst.mockResolvedValueOnce({ payment: { id: "p", currentAttemptId: "new" } });
  await expect(endCheckout("r", "old")).rejects.toThrow(/refresh/i);
  expect(checkCheckout).not.toHaveBeenCalled();
});
it("checks an owned session without cancelling it", async () => {
  findFirst.mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ payment: { id: "p", currentAttemptId: "a" } });
  await expect(refreshCheckout("r")).rejects.toThrow();
  await refreshCheckout("r");
  expect(checkCheckout).toHaveBeenLastCalledWith("p", false, "a");
});
it("rejects a stale cash selection", async () => {
  findUnique.mockResolvedValue({
    documentRequest: { userId: "u", revision: 1, status: "Pending" },
    status: "Pending",
  });
  await expect(selectCashPayment("p", 0)).rejects.toThrow(/refresh/i);
});
it("cash requires verified inactivity and permanently records confirmation", async () => {
  const payment = {
    id: "p",
    documentRequest: { userId: "u", revision: 1, status: "Pending" },
    status: "Failed",
    currentAttemptId: "a",
    updatedAt: new Date(),
  };
  findUnique.mockResolvedValue({
    ...payment,
    currentAttempt: { state: "UNKNOWN" },
  });
  await expect(selectCashPayment("p", 1)).rejects.toThrow(/checkout/i);
  expect(update).not.toHaveBeenCalled();
  findUnique.mockResolvedValue({
    ...payment,
    currentAttempt: { state: "INACTIVE" },
  });
  await selectCashPayment("p", 1);
  expect(query.mock.calls[0][0].join("?")).toMatch(
    /FROM "studentProfile"[\s\S]*FOR NO KEY UPDATE/,
  );
  expect(update.mock.calls[0][0].data).toMatchObject({
    currentAttemptId: null,
    providerCheckoutId: null,
    cashConfirmed: true,
    channel: "CASH",
    status: "Pending",
  });
});

it("flags scheduled pickups by open date and time slot on each load", async () => {
  const dates = ["2099-12-07", "2099-12-08", "2099-12-09"];
  const rows = dates.map((key) => ({ date: new Date(key) }));
  findMany.mockResolvedValue(rows);
  const counts = [
    { ...rows[0], timeSlot: "AM", _count: { _all: 15 } },
    { ...rows[0], timeSlot: "PM", _count: { _all: 14 } },
    { ...rows[1], timeSlot: "PM", _count: { _all: 16 } },
  ];
  groupBy.mockResolvedValueOnce(counts);
  expect(await getAvailableAppointmentDates()).toEqual([
    { date: dates[0], slots: ["AM", "PM"], busySlots: ["AM"] },
    { date: dates[1], slots: ["AM", "PM"], busySlots: ["PM"] },
    { date: dates[2], slots: ["AM", "PM"], busySlots: [] },
  ]);
  expect(groupBy).toHaveBeenCalledWith({
    by: ["date", "timeSlot"],
    where: { status: "Scheduled", date: { in: rows.map((row) => row.date) } },
    _count: { _all: true },
  });
  groupBy.mockResolvedValueOnce([{ ...counts[0], _count: { _all: 14 } }]);
  expect((await getAvailableAppointmentDates())[0].busySlots).toEqual([]);
  findMany.mockResolvedValueOnce([]);
  expect(await getAvailableAppointmentDates()).toEqual([]);
  expect(groupBy).toHaveBeenCalledTimes(2);
});
