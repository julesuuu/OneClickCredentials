import { beforeEach, expect, it, vi } from "vitest";
import {
  getAdminAppointment,
  getAppointmentPage,
} from "./appointments/actions";
import { getPaymentSummary, getRequestPage } from "./requests/actions";
import { scheduleHref } from "./workspace-links";

const mocks = vi.hoisted(() => ({
  guard: vi.fn(),
  requests: vi.fn(),
  payments: vi.fn(),
  appointments: vi.fn(),
  booking: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth-guards", () => ({ requireAdmin: mocks.guard }));
vi.mock("@/lib/prisma", () => ({
  default: {
    documentRequest: { findMany: mocks.requests },
    payment: { groupBy: mocks.payments },
    appointment: { findMany: mocks.appointments, findUnique: mocks.booking },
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
    () => getAdminAppointment("booking"),
    getPaymentSummary,
  ])
    await expect(read()).rejects.toThrow("Forbidden");
  for (const query of [
    mocks.requests,
    mocks.appointments,
    mocks.payments,
    mocks.booking,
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
    status: "Paid",
    date: "2026-12-21",
    sort: "oldest",
  });
  expect(mocks.requests.mock.calls[0][0]).toMatchObject({
    where: {
      payment: {
        is: {
          status: "Pending",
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
