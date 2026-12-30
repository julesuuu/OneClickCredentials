import { beforeEach, expect, it, vi } from "vitest";
import {
  getAdminAppointment,
  getAppointmentPage,
  getPickupWorkload,
} from "./appointments/actions";
import { getPaymentSummary, getRequestPage } from "./requests/actions";
import { scheduleHref } from "./workspace-links";
import { updateFilters } from "./queue-pagination";

const mocks = vi.hoisted(() => ({
  guard: vi.fn(),
  requests: vi.fn(),
  payments: vi.fn(),
  appointments: vi.fn(),
  booking: vi.fn(),
  counts: vi.fn(),
  cancellations: vi.fn(),
  history: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth-guards", () => ({ requireAdmin: mocks.guard }));
vi.mock("@/lib/prisma", () => ({
  default: {
    documentRequest: { findMany: mocks.requests },
    payment: { groupBy: mocks.payments },
    $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
    appointment: {
      findMany: mocks.appointments, findUnique: mocks.booking,
      groupBy: mocks.counts, aggregate: mocks.history,
    },
    appointmentCancellation: { count: mocks.cancellations },
  },
}));
vi.mock("@/lib/email", () => ({}));
vi.mock("./notification-email", () => ({}));

const filters = {
  page: 2,
  search: "",
  status: "",
  date: "",
  method: "",
  view: "all",
  sort: "newest",
} as const;
beforeEach(() => {
  vi.resetAllMocks();
  mocks.requests.mockResolvedValue([]);
  mocks.appointments.mockResolvedValue([]);
});

it("checks admin access before every queue, summary and detail lookup", async () => {
  mocks.guard.mockRejectedValue(new Error("Forbidden"));
  for (const read of [
    () => getRequestPage(filters),
    () => getAppointmentPage(filters),
    () => getPickupWorkload({ date: "2027-03-18" }),
    () => getAdminAppointment("booking"),
    getPaymentSummary,
  ])
    await expect(read()).rejects.toThrow("Forbidden");
  for (const query of [
    mocks.requests,
    mocks.appointments,
    mocks.payments,
    mocks.booking,
    mocks.counts,
    mocks.cancellations,
    mocks.history,
  ]) {
    expect(query).not.toHaveBeenCalled();
  }
});

it("uses a bounded lookahead and deterministic ordering for request pages", async () => {
  const rows = Array.from({ length: 11 }, (_, id) => ({ id }));
  mocks.requests.mockResolvedValue(rows);
  const page = await getRequestPage({
    ...filters,
    search: "  abc%_  ",
    status: "Ready",
  });
  expect(page).toEqual({ rows: rows.slice(0, 10), hasNext: true });
  expect(mocks.requests.mock.calls[0][0]).toMatchObject({
    take: 11,
    skip: 10,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    where: {
      status: "Ready",
      OR: expect.arrayContaining([
        { referenceNumber: { contains: "abc\\%\\_", mode: "insensitive" } },
      ]),
    },
  });
});

it("applies Manila date boundaries to payment creation and enforces pending review", async () => {
  await getRequestPage({
    ...filters,
    view: "review",
    method: "Cash",
    status: "Paid",
    date: "2026-12-21",
    sort: "oldest",
  });
  expect(mocks.requests.mock.calls[0][0]).toMatchObject({
    where: {
      payment: {
        is: {
          status: "Pending",
          method: "Cash",
          createdAt: {
            gte: new Date("2026-12-20T16:00Z"),
            lt: new Date("2026-12-21T16:00Z"),
          },
        },
      },
    },
    orderBy: [{ payment: { createdAt: "asc" } }, { id: "asc" }],
  });
});

it.each(["review", "history"] as const)("includes GCash in Online for %s", async (view) => {
  await getRequestPage({ ...filters, view, method: "Online" });
  expect(mocks.requests.mock.calls[0][0].where.payment.is.method)
    .toEqual({ in: ["Online", "GCash"] });
});

it("ignores payment method when looking for checkout exceptions", async () => {
  await getRequestPage({ ...filters, view: "exceptions", method: "Cash" });
  await getRequestPage({ ...filters, view: "exceptions" });
  expect(mocks.requests.mock.calls[0][0]).toEqual(mocks.requests.mock.calls[1][0]);
});

it("filters payment history by payment status and method", async () => {
  await getRequestPage({
    ...filters,
    view: "history",
    method: "Cash",
    status: "Paid",
  });
  expect(mocks.requests.mock.calls[0][0].where.payment.is).toMatchObject({
    method: "Cash",
    status: "Paid",
  });
});

it("preserves ledger totals and unique methods across all pages", async () => {
  mocks.payments.mockResolvedValue([
    { status: "Pending", method: "Cash", _count: 12, _sum: { amount: 1200 } },
    { status: "Failed", method: "Online", _count: 1, _sum: { amount: 200 } },
    { status: "Paid", method: "Cash", _count: 2, _sum: { amount: 300 } },
    { status: "Refunded", method: "Cash", _count: 1, _sum: { amount: 100 } },
  ]);
  expect(await getPaymentSummary()).toEqual({
    methods: ["Cash", "Online"],
    totals: { pending: 12, collected: 300, outstanding: 1400 },
  });
});

it("combines the overdue cutoff with the selected pickup date", async () => {
  await getAppointmentPage({
    ...filters,
    status: "Overdue",
    date: "2026-01-01",
    sort: "earliest",
  });
  expect(mocks.appointments.mock.calls[0][0]).toMatchObject({
    skip: 10,
    take: 11,
    where: {
      status: "Scheduled",
      date: { equals: new Date("2026-01-01"), lt: expect.any(Date) },
    },
    orderBy: [{ date: "asc" }, { timeSlot: "asc" }, { id: "asc" }],
  });
});

it.each(["AM", "PM", null])("switching to %s resets only the page and session", (slot) => {
  const active = "date=2027-03-18&q=student&status=Scheduled&review=1&sort=earliest";
  const replaceState = vi.fn();
  vi.stubGlobal("window", {
    location: { href: `https://example.org/admin/appointments?${active}&page=3&slot=PM` },
    history: { replaceState },
  });
  try {
    updateFilters({ slot });
    expect(replaceState.mock.calls[0][2].search).toBe(`?${active}${slot ? `&slot=${slot}` : ""}`);
  } finally {
    vi.unstubAllGlobals();
  }
});

it.each(["AM", "PM", undefined] as const)("filters %s before pagination and counts all pages", async (slot) => {
  const date = "2027-03-18";
  await getAppointmentPage({ ...filters, slot, date, status: "Scheduled", search: "student" });
  expect(mocks.appointments.mock.calls[0][0]).toMatchObject({
    skip: 10, take: 11,
    where: {
      timeSlot: slot, date: { equals: new Date(date) }, status: "Scheduled",
      documentRequest: { OR: expect.any(Array) },
    },
  });
  mocks.counts.mockResolvedValue([
    { status: "Scheduled", _count: 13 }, { status: "Completed", _count: 4 },
  ]);
  mocks.cancellations.mockResolvedValue(2);
  mocks.history.mockResolvedValue({ _max: { cancellationHistorySince: null } });
  expect(await getPickupWorkload({ date, slot })).toEqual({
    scheduled: 13, completed: 4, cancellations: 2, incompleteHistory: false,
  });
  const where = { date: new Date(date), timeSlot: slot };
  expect(mocks.cancellations).toHaveBeenCalledWith({ where });
  expect(mocks.counts.mock.calls[0][0].where).toEqual({
    ...where, status: { in: ["Scheduled", "Completed"] },
  });
});

it("flags possibly missing events through the last day bookable at rollout in Manila", async () => {
  mocks.counts.mockResolvedValue([]);
  mocks.cancellations.mockResolvedValue(0);
  mocks.history.mockResolvedValue({
    _max: { cancellationHistorySince: new Date("2026-12-31T16:10Z") },
  });
  expect(await getPickupWorkload({ date: "2027-01-31", slot: "PM" })).toEqual({
    scheduled: 0, completed: 0, cancellations: 0, incompleteHistory: true,
  });
  expect((await getPickupWorkload({ date: "2027-02-01" })).incompleteHistory).toBe(false);
});

it("loads a booking independently and retains the schedule page on return", async () => {
  await getAdminAppointment("booking");
  expect(mocks.booking.mock.calls[0][0].where).toEqual({ id: "booking" });
  expect(scheduleHref("booking", "sort=earliest&page=2")).toBe(
    "/admin/appointments?booking=booking&sort=earliest&page=2",
  );
});

it("rejects invalid page and date inputs before querying", async () => {
  await expect(getRequestPage({ ...filters, page: -1 })).rejects.toThrow();
  await expect(
    getAppointmentPage({ ...filters, date: "2026-02-30" }),
  ).rejects.toThrow();
  expect(mocks.requests).not.toHaveBeenCalled();
  expect(mocks.appointments).not.toHaveBeenCalled();
});
