import { beforeEach, expect, it, vi } from "vitest";
import { sendDocumentRequestStatusEmail, sendStudentNotificationEmail } from "@/lib/email";
import { launchAttempt, reserveAttempt } from "@/lib/checkout-attempts";
import { resolveRequestStaffActor } from "@/lib/request-actor";
import {
  rejectRequest,
  updateRequestStatus,
} from "@/app/(admin)/admin/requests/actions";
import { createAppointment, rescheduleAppointment } from "../appointments/actions";
import { latestBookableDate, formatDateKey } from "@/lib/appointment-rules";
import { confirmRequest, lookupConfirmation } from "./actions";

const db = vi.hoisted(() => ({
  $transaction: vi.fn(),
  $queryRaw: vi.fn(),
  documentType: { findMany: vi.fn() },
  documentRequest: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  appointment: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
  notification: { create: vi.fn() },
  studentProfile: { findUnique: vi.fn() },
  payment: {
    create: vi.fn(),
    update: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
  paymentEvent: { findUnique: vi.fn(), createMany: vi.fn() },
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ default: db }));
vi.mock("@/lib/auth-guards", () => ({
  isAuthError: () => false,
  IncompleteStudentProfileError: class extends Error {},
  requireStudent: async () => ({ user: { id: "u", email: "u@example.com", emailVerified: true } }),
  requireAdmin: async () => ({ user: { id: "staff" } }),
  requireCompleteStudentProfile: async () => ({
    session: { user: { id: "u", email: "u@example.com", emailVerified: true } },
  }),
}));
vi.mock("@/lib/request-actor", () => ({
  resolveRequestStaffActor: vi.fn(),
}));
vi.mock("@/lib/email", () => ({
  sendStudentNotificationEmail: vi.fn(),
  sendDocumentRequestStatusEmail: vi.fn(),
}));
vi.mock("@/lib/checkout-attempts", () => ({
  launchAttempt: vi.fn(),
  reserveAttempt: vi.fn(),
}));
vi.mock("@/lib/payments", () => ({ lockPayment: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const input = {
  expectedStudentId: "u",
  submitToken: "token",
  channel: "CASH" as const,
  documentIds: ["a", "b"],
  prices: { a: 200, b: 100 },
};
const edit = { requestId: "r", revision: 1 };
const saved = {
  id: "r",
  userId: "u",
  referenceNumber: "ref",
  revision: 1,
  status: "Pending",
  totalPrice: 150,
  appointment: null,
  items: [
    { documentTypeId: "a", unitPrice: 50 },
    { documentTypeId: "b", unitPrice: 100 },
  ],
  payment: {
    id: "p",
    updatedAt: new Date(),
    status: "Failed",
    amount: 150,
    cashConfirmed: false,
    currentAttemptId: null,
    currentAttempt: null,
  },
};
beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation((fn) => fn(db));
  db.$queryRaw.mockResolvedValue([{ lastNumber: 1 }]);
  db.documentType.findMany.mockResolvedValue([
    { id: "a", name: "A", price: 200 },
    { id: "b", name: "B", price: 100 },
  ]);
  db.documentRequest.findFirst.mockResolvedValue(null);
  db.documentRequest.findMany.mockResolvedValue([]);
  db.documentRequest.findUnique.mockImplementation(({ where }) =>
    where.id ? saved : null,
  );
  db.documentRequest.create.mockResolvedValue({
    ...saved,
    revision: 0,
    totalPrice: 300,
  });
  db.documentRequest.update.mockResolvedValue({ ...saved, revision: 2 });
  db.payment.create.mockResolvedValue({ id: "p", status: "Pending" });
  db.paymentEvent.createMany.mockResolvedValue({ count: 1 });
  vi.mocked(reserveAttempt).mockResolvedValue("attempt");
  vi.mocked(launchAttempt).mockResolvedValue("url");
});

it("rejects a stale student session before writing or resolving a draft", async () => {
  const stale = { ...input, expectedStudentId: "previous" };
  await expect(confirmRequest(stale)).resolves.toEqual({ rejected: "account" });
  await expect(lookupConfirmation(stale)).rejects.toThrow(/account/i);
  expect(db.$transaction).not.toHaveBeenCalled();
  expect(reserveAttempt).not.toHaveBeenCalled();
});

it("resolves committed tokens without launching checkout or writing", async () => {
  db.documentRequest.findUnique.mockResolvedValue({
    ...saved,
    payment: { status: "Paid", channel: "GCASH" },
  });
  expect(await lookupConfirmation(input)).toEqual({
    requestId: "r",
    nextStep: "appointment",
  });
  expect(db.$queryRaw.mock.calls[0][0].join("?")).toMatch(/FOR NO KEY UPDATE/);
  expect(launchAttempt).not.toHaveBeenCalled();
  expect(db.payment.update).not.toHaveBeenCalled();
  expect(sendStudentNotificationEmail).not.toHaveBeenCalled();
});

it("replay uses the saved online channel despite a cash retry", async () => {
  db.paymentEvent.findUnique.mockResolvedValue({
    payment: { status: "Pending", channel: "GCASH", documentRequest: saved },
  });
  expect(await confirmRequest(input)).toEqual({
    requestId: "r",
    nextStep: "payment",
    checkoutUrl: null,
  });
  expect(db.documentRequest.create).not.toHaveBeenCalled();
});

it("replayed confirmation", async () => {
  const result = await confirmRequest(input);
  expect(db.$queryRaw.mock.calls[0][0].join("?")).toMatch(
    /FROM "studentProfile"[\s\S]*FOR NO KEY UPDATE/,
  );
  expect(result).toEqual({
    requestId: "r",
    checkoutUrl: null,
    nextStep: "appointment",
  });
  db.paymentEvent.findUnique.mockResolvedValue({
    payment: {
      ...saved.payment,
      status: "Pending",
      channel: "CASH",
      documentRequest: saved,
    },
  });
  expect(await confirmRequest(input)).toEqual(result);
  expect(sendStudentNotificationEmail).toHaveBeenCalledTimes(1);
  expect(db.payment.update.mock.calls[0][0].data.cashConfirmed).toBe(true);
});

it("snapshots the trusted staff actor and requires a unique confirmation event", async () => {
  vi.mocked(resolveRequestStaffActor).mockResolvedValue({
    id: "staff",
    role: "admin",
    name: "Staff",
  });
  await confirmRequest(input);
  expect(db.documentRequest.create.mock.calls[0][0].data).toMatchObject({
    submittedByStaffId: "staff",
    submittedByStaffName: "Staff",
    submittedByStaffRole: "admin",
    userId: "u",
  });
  expect(db.paymentEvent.createMany.mock.calls[0][0]).toMatchObject({
    skipDuplicates: false,
    data: [{ actorType: "Admin", actorUserId: "staff" }],
  });
});

const staffView = {
  ...saved,
  user: { studentProfile: { id: "profile" } },
  items: [{ documentType: { name: "A" } }],
};
it("staff processing checks the revision while acquiring the request lock", async () => {
  db.documentRequest.findUnique.mockResolvedValue(staffView);
  db.documentRequest.updateMany.mockResolvedValue({ count: 0 });
  await expect(updateRequestStatus("r", "Processing", 1)).rejects.toThrow(
    /refresh/i,
  );
  expect(db.documentRequest.updateMany.mock.calls[0][0].where.revision).toBe(1);
});
it("staff rejection rolls back when checkout is unresolved", async () => {
  const payment = {
    ...saved.payment,
    currentAttemptId: "attempt",
    currentAttempt: { state: "UNKNOWN" },
  };
  db.documentRequest.findUnique.mockResolvedValue({ ...staffView, payment });
  db.documentRequest.updateMany.mockResolvedValue({ count: 1 });
  db.payment.findUnique.mockResolvedValue(payment);
  expect(await rejectRequest("r", "Missing ID", 1, "Pending")).toMatchObject({
    success: false, error: expect.stringMatching(/refresh/i),
  });
  expect(db.payment.updateMany).not.toHaveBeenCalled();
});
it("booking rechecks request revision under lock", async () => {
  const request = {
    ...staffView,
    payment: { status: "Pending", channel: "CASH" },
  };
  db.documentRequest.findFirst.mockResolvedValue(request);
  db.documentRequest.findUnique.mockResolvedValue({ ...request, revision: 2 });
  db.appointment.findUnique.mockResolvedValue(null);
  db.studentProfile.findUnique.mockResolvedValue({ id: "profile" });
  await expect(
    createAppointment("r", formatDateKey(latestBookableDate()), "AM"),
  ).rejects.toThrow(/refresh/i);
  expect(db.appointment.create).not.toHaveBeenCalled();
});
it.each(["Ready", "Processing"])("uses the locked %s status for pickup email", async (status) => {
  const date = latestBookableDate();
  const request = { ...staffView, payment: { status: "Paid", channel: "GCASH" } };
  db.documentRequest.findFirst.mockResolvedValue(request);
  db.documentRequest.findUnique.mockResolvedValue({ ...request, status });
  db.appointment.findUnique.mockResolvedValue(null);
  db.studentProfile.findUnique.mockResolvedValue({ id: "profile" });
  db.appointment.create.mockResolvedValue({
    id: "a", documentRequestId: "r", status: "Scheduled", date, timeSlot: "AM",
  });
  await createAppointment("r", formatDateKey(date), "AM");
  if (status === "Ready") {
    expect(sendDocumentRequestStatusEmail).toHaveBeenCalledWith(expect.objectContaining({
      to: "u@example.com", requestId: "r", status,
      appointment: { date, timeSlot: "AM", event: "booked" },
    }));
    expect(sendStudentNotificationEmail).not.toHaveBeenCalled();
  } else {
    expect(sendDocumentRequestStatusEmail).not.toHaveBeenCalled();
    expect(sendStudentNotificationEmail).toHaveBeenCalledTimes(1);
  }
});

it.each(["before save", "during update"])("rejects stale rescheduling %s", async (when) => {
  const date = latestBookableDate();
  const updatedAt = new Date(1000);
  db.studentProfile.findUnique.mockResolvedValue({ id: "profile" });
  db.appointment.findFirst.mockResolvedValue({
    id: "a", documentRequestId: "r", documentRequest: staffView, updatedAt,
  });
  const version = when === "before save" ? new Date(0) : updatedAt;
  if (when === "during update") db.appointment.update.mockRejectedValueOnce({ code: "P2025" });
  expect(await rescheduleAppointment("a", formatDateKey(date), "PM", version.toISOString()))
    .toEqual({ error: expect.stringMatching(/refresh/i) });
  if (when === "before save") expect(db.appointment.update).not.toHaveBeenCalled();
  else expect(db.appointment.update.mock.calls[0][0].where).toEqual({
    id: "a", status: "Scheduled", updatedAt,
  });
  expect(db.notification.create).not.toHaveBeenCalled();
  expect(sendDocumentRequestStatusEmail).not.toHaveBeenCalled();
});

it.each(["Ready", "Processing"])("rescheduling a %s request checks the saved schedule", async (status) => {
  const date = latestBookableDate();
  db.studentProfile.findUnique.mockResolvedValue({ id: "profile" });
  const appointment = {
    id: "a", documentRequestId: "r", documentRequest: staffView, status: "Scheduled", updatedAt: date,
  };
  db.appointment.findFirst.mockResolvedValue(appointment);
  db.appointment.update.mockResolvedValue({
    ...appointment, date, timeSlot: "PM", documentRequest: { ...staffView, status },
  });
  await rescheduleAppointment("a", formatDateKey(date), "PM", date.toISOString());
  if (status === "Ready") {
    expect(sendDocumentRequestStatusEmail).toHaveBeenCalledWith(expect.objectContaining({
      status, appointment: { date, timeSlot: "PM", event: "rescheduled" },
    }));
  } else {
    expect(sendDocumentRequestStatusEmail).not.toHaveBeenCalled();
  }
});

it("returns the saved reschedule even if pickup email throws", async () => {
  const date = latestBookableDate();
  const appointment = {
    id: "a", documentRequestId: "r", status: "Scheduled", date, timeSlot: "PM", updatedAt: date,
    documentRequest: { ...staffView, status: "Ready" },
  };
  db.studentProfile.findUnique.mockResolvedValue({ id: "profile" });
  db.appointment.findFirst.mockResolvedValue(appointment);
  db.appointment.update.mockResolvedValue(appointment);
  vi.mocked(sendDocumentRequestStatusEmail).mockRejectedValueOnce(new Error("Offline"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const result = await rescheduleAppointment("a", formatDateKey(date), "PM", date.toISOString());
    if ("error" in result) throw new Error(result.error);
    expect(result.id).toBe("a");
    expect(result.documentRequest).not.toHaveProperty("status");
    expect(log).toHaveBeenCalledOnce();
  } finally {
    log.mockRestore();
  }
});

it("same token different owner denied", async () => {
  db.documentRequest.findUnique.mockResolvedValue({
    ...saved,
    userId: "other",
  });
  await expect(confirmRequest(input)).resolves.toEqual({ rejected: "invalid" });
  expect(db.documentRequest.create).not.toHaveBeenCalled();
});
it("replays an edit after a lost response without reserving another attempt", async () => {
  const revised = { ...input, channel: "GCASH" as const, edit };
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    vi.mocked(launchAttempt).mockRejectedValueOnce(new Error("timeout for student@example.test"));
    expect(await confirmRequest(revised)).toEqual({
      nextStep: "payment",
      requestId: "r",
      checkoutUrl: null,
    });
    expect(log).toHaveBeenCalledWith("Could not launch saved checkout", "Unclassified");
    const event = db.paymentEvent.createMany.mock.calls[0][0].data[0];
    expect(event.metadata).toMatchObject({
      oldItems: saved.items,
      attemptId: "attempt",
      revision: 2,
    });
    db.paymentEvent.findUnique.mockResolvedValue({
      ...event,
      payment: { documentRequest: { ...saved, revision: 2 } },
    });
    expect(await confirmRequest(revised)).toEqual({
      nextStep: "payment",
      requestId: "r",
      checkoutUrl: "url",
    });
    expect(reserveAttempt).toHaveBeenCalledTimes(1);
    expect(db.documentRequest.update).toHaveBeenCalledTimes(1);
    expect(sendStudentNotificationEmail).not.toHaveBeenCalled();
  } finally {
    log.mockRestore();
  }
});
it("rejects a checkout replacement even if already inactive under lock", async () => {
  db.documentRequest.findUnique
    .mockResolvedValueOnce(saved)
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({
      ...saved,
      payment: {
        ...saved.payment,
        currentAttemptId: "new",
        currentAttempt: { state: "INACTIVE" },
      },
    });
  await expect(confirmRequest({ ...input, edit })).resolves.toEqual({
    rejected: "stale",
  });
  expect(db.payment.update).not.toHaveBeenCalled();
});
it.each([[], ["a", "a"], [""]])(
  "rejects invalid selections %j",
  async (...documentIds) => {
    await expect(confirmRequest({ ...input, documentIds })).resolves.toEqual({
      rejected: "invalid",
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  },
);
it("rejects inactive documents", async () => {
  db.documentType.findMany.mockResolvedValue([{ id: "b", price: 100 }]);
  expect(await confirmRequest(input)).toEqual({
    rejected: "documents",
    inactive: ["a"],
    overlap: [],
  });
  expect(db.documentRequest.create).not.toHaveBeenCalled();
});
it("returns all overlapping and inactive documents before any write", async () => {
  db.documentRequest.findMany.mockResolvedValue([
    { items: [{ documentTypeId: "a" }] },
    { items: [{ documentTypeId: "b" }] },
  ]);
  db.documentType.findMany.mockResolvedValue([
    { id: "a", price: 200 },
    { id: "b", price: 100 },
  ]);
  expect(
    await confirmRequest({
      ...input,
      documentIds: ["a", "b", "c"],
      channel: "GCASH",
    }),
  ).toEqual({
    rejected: "documents",
    inactive: ["c"],
    overlap: ["a", "b"],
  });
  expect(db.documentRequest.create).not.toHaveBeenCalled();
  expect(reserveAttempt).not.toHaveBeenCalled();
  expect(sendStudentNotificationEmail).not.toHaveBeenCalled();
});
it("reordered retry after fee increase", async () => {
  const originalTotal = saved.totalPrice;
  await confirmRequest({
    ...input,
    edit,
    documentIds: ["b", "a"],
    channel: "GCASH",
  });
  const payment = db.payment.update.mock.calls[0][0].data;
  expect(payment.amount).toBe(originalTotal);
  expect(payment.cashConfirmed).toBeUndefined();
});
it("changed set reprices every item", async () => {
  db.documentRequest.findUnique.mockImplementation(({ where }) =>
    where.id ? { ...saved, items: [saved.items[0]] } : null,
  );
  await confirmRequest({ ...input, edit });
  expect(db.payment.update.mock.calls[0][0].data.amount).toBe(300);
  expect(
    db.documentRequest.update.mock.calls[0][0].data.items.create[0].unitPrice,
  ).toBe(200);
  expect(sendStudentNotificationEmail).not.toHaveBeenCalled();
});
it("stale quote writes nothing", async () => {
  expect(await confirmRequest({ ...input, prices: { a: 50, b: 100 } })).toEqual(
    { review: input.prices },
  );
  expect(db.documentRequest.create).not.toHaveBeenCalled();
  expect(db.payment.update).not.toHaveBeenCalled();
});
it("own items excluded", async () => {
  await confirmRequest({ ...input, edit });
  expect(db.documentRequest.findMany.mock.calls[0][0].where.id).toEqual({
    not: "r",
  });
});
it("two tabs overlapping", async () => {
  await confirmRequest(input);
  db.documentRequest.findMany.mockResolvedValue([
    { items: [{ documentTypeId: "a" }] },
  ]);
  await expect(
    confirmRequest({ ...input, submitToken: "other" }),
  ).resolves.toEqual({ rejected: "documents", inactive: [], overlap: ["a"] });
  expect(db.documentRequest.create).toHaveBeenCalledTimes(1);
});
it("stale revision rejected", async () => {
  await expect(
    confirmRequest({ ...input, edit: { ...edit, revision: 0 } }),
  ).resolves.toEqual({ rejected: "stale" });
  expect(db.payment.update).not.toHaveBeenCalled();
});
it.each([
  { appointment: { status: "Scheduled" } },
  { status: "Processing" },
  {
    payment: {
      ...saved.payment,
      currentAttemptId: "new",
      currentAttempt: { state: "UNKNOWN" },
    },
  },
])("booking or processing wins before edit %j", async (change) => {
  db.documentRequest.findUnique.mockImplementation(({ where }) =>
    where.id ? { ...saved, ...change } : null,
  );
  await expect(confirmRequest({ ...input, edit })).resolves.toEqual({
    rejected: "stale",
  });
  expect(db.payment.update).not.toHaveBeenCalled();
});
it("cash remains locked after switch", async () => {
  db.documentRequest.findUnique.mockImplementation(({ where }) =>
    where.id
      ? {
          ...saved,
          payment: { ...saved.payment, channel: "GCASH", cashConfirmed: true },
        }
      : null,
  );
  await expect(
    confirmRequest({ ...input, edit, documentIds: ["a"] }),
  ).resolves.toEqual({ rejected: "stale" });
  expect(db.payment.update).not.toHaveBeenCalled();
});
it.each(["GCASH", "PAYMAYA", "QRPH"] as const)(
  "reserves %s and checks its limit",
  async (channel) => {
    expect(await confirmRequest({ ...input, channel })).toEqual({
      nextStep: "payment",
      requestId: "r",
      checkoutUrl: "url",
    });
    expect(reserveAttempt).toHaveBeenCalledWith(db, "p", channel, 0);
    const price = channel === "QRPH" ? 50001 : 100001;
    db.documentType.findMany.mockResolvedValue([{ id: "a", price }]);
    await expect(
      confirmRequest({
        ...input,
        channel,
        documentIds: ["a"],
        prices: { a: price },
      }),
    ).resolves.toEqual({ rejected: "channel" });
    expect(db.documentRequest.create).toHaveBeenCalledTimes(1);
  },
);
