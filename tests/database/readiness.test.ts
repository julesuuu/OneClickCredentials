import { setTimeout as delay } from "node:timers/promises";
import { afterAll, beforeAll, beforeEach, expect, inject, it, vi } from "vitest";
import { updateRequestStatus } from "@/app/(admin)/admin/requests/actions";
import { createAppointment } from "@/app/(student)/dashboard/appointments/actions";
import { manilaToday } from "@/lib/appointment-rules";
import { reconcileSession, reserveAttempt } from "@/lib/checkout-attempts";
import { databaseConfig } from "@/lib/database-config";
import { sendDocumentRequestStatusEmail, sendStudentNotificationEmail } from "@/lib/email";
import { confirmPaymentPaid } from "@/lib/payments";
import prisma from "@/lib/prisma";

vi.hoisted(() => {
  const url = inject("testDatabaseUrl");
  if (!url) throw new Error("Run npm run test:db with a disposable database.");
  vi.stubEnv("DATABASE_MODE", "postgres");
  vi.stubEnv("PG_DATABASE_URL", url);
  vi.stubEnv("DATABASE_URL", url);
  vi.stubEnv("DIRECT_URL", url);
  vi.stubEnv("XENDIT_SECRET_KEY", "");
  vi.stubEnv("RESEND_API_KEY", "");
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth-guards", () => ({
  requireStudent: async () => ({ user: { id: "student", email: "student@example.org" } }),
  requireAdmin: async () => ({ user: { id: "registrar", name: "Registrar" } }),
}));
vi.mock("@/lib/email", () => ({
  sendStudentNotificationEmail: vi.fn(),
  sendDocumentRequestStatusEmail: vi.fn(),
}));

beforeAll(async () => {
  await prisma.user.create({
    data: {
      id: "student",
      name: "Test Student",
      email: "student@example.org",
      studentProfile: {
        create: {
          fullName: "Test Student",
          studentNumber: "TEST-1",
          gender: "X",
          birthDate: new Date("2000-01-01"),
          phoneNumber: "0",
          course: "Test",
          yearLevel: "1",
        },
      },
    },
  });
  await prisma.documentType.create({ data: { id: "doc", name: "Transcript", price: 150 } });
});

beforeEach(() => vi.clearAllMocks());
afterAll(async () => prisma.$disconnect());

async function seedRequest(id: string) {
  await prisma.documentRequest.create({
    data: {
      id,
      userId: "student",
      referenceNumber: `TEST-${id}`,
      totalPrice: 150,
      items: { create: { documentTypeId: "doc", unitPrice: 150 } },
      payment: { create: { id: `pay-${id}`, amount: 150, channel: "CASH" } },
    },
  });
}

const cash = { method: "Cash", expectedAmount: 150 } as const;

async function seedCheckout(id: string) {
  await seedRequest(id);
  const paymentId = `pay-${id}`;
  const attempt = await prisma.checkoutAttempt.create({
    data: {
      paymentId,
      state: "ACTIVE",
      revision: 0,
      amount: 150,
      channel: "GCASH",
      providerSessionId: `session-${id}`,
    },
  });
  await prisma.payment.update({
    where: { id: paymentId },
    data: {
      method: "Online",
      channel: "GCASH",
      currentAttemptId: attempt.id,
      providerCheckoutId: attempt.providerSessionId,
    },
  });
  return {
    payment_session_id: `session-${id}`,
    reference_id: attempt.id,
    payment_id: `provider-${id}`,
    status: "COMPLETED" as const,
    amount: 150,
    currency: "PHP",
    payment_link_url: "https://checkout.example.org",
  };
}

async function withBusyPool(holdMs: number, run: () => Promise<void>) {
  const config = databaseConfig({
    DATABASE_MODE: "postgres",
    PG_DATABASE_URL: inject("testDatabaseUrl"),
  });
  if (config.mode !== "postgres") throw new Error("Expected the PostgreSQL test pool");

  // Start the clock only after every connection has been checked out.
  const full = Promise.withResolvers<void>();
  let acquired = 0;
  const holders = Promise.all(
    Array.from({ length: config.pool.max }, () =>
      prisma.$transaction(
        async () => {
          if (++acquired === config.pool.max) full.resolve();
          await full.promise;
          await delay(holdMs);
        },
        { timeout: 10_000 },
      ),
    ),
  );
  await Promise.race([full.promise, holders]);
  try {
    await run();
  } finally {
    await holders;
  }
}

it("settles once when the PostgreSQL pool stays busy past Prisma's default wait", async () => {
  const session = await seedCheckout("busy");
  await withBusyPool(2500, async () => {
    expect(await reconcileSession(session, "webhook")).toBe("paid");
  });
  expect(await reconcileSession(session, "return_page")).toBe("paid");
  const payment = await prisma.payment.findUniqueOrThrow({
    where: { id: "pay-busy" },
    include: { events: true, currentAttempt: true },
  });
  expect(payment).toMatchObject({
    status: "Paid",
    providerPaymentId: session.payment_id,
    currentAttempt: { state: "COMPLETED" },
    events: [{ type: "PAID", source: "webhook" }],
  });
  expect(await prisma.notification.count({
    where: { relatedEntityId: payment.id, type: "PAYMENT_PAID" },
  })).toBe(1);
  expect(sendStudentNotificationEmail).toHaveBeenCalledTimes(1);
});

it("leaves no partial settlement after pool timeout and accepts redelivery", async () => {
  const session = await seedCheckout("timeout");
  const paymentId = "pay-timeout";
  await withBusyPool(5600, async () => {
    await expect(reconcileSession(session, "webhook")).rejects.toThrow(/time/i);
  });
  const payment = await prisma.payment.findUniqueOrThrow({
    where: { id: paymentId },
    include: { currentAttempt: true, events: true },
  });
  expect(payment).toMatchObject({
    status: "Pending",
    paidAt: null,
    providerPaymentId: null,
    currentAttempt: { state: "ACTIVE" },
    events: [],
  });
  const notices = () => prisma.notification.count({ where: { relatedEntityId: paymentId } });
  expect(await notices()).toBe(0);
  expect(sendStudentNotificationEmail).not.toHaveBeenCalled();
  expect(await reconcileSession(session, "webhook")).toBe("paid");
  expect(await prisma.paymentEvent.count({ where: { paymentId, type: "PAID" } })).toBe(1);
  expect(await notices()).toBe(1);
  expect(sendStudentNotificationEmail).toHaveBeenCalledTimes(1);
});

it("settles a simultaneous webhook and return confirmation once", async () => {
  const session = await seedCheckout("online");
  const outcomes = await Promise.all([
    reconcileSession(session, "webhook"),
    reconcileSession(session, "return_page"),
  ]);
  expect(outcomes).toEqual(["paid", "paid"]);
  const payment = await prisma.payment.findUniqueOrThrow({
    where: { id: "pay-online" },
    include: { currentAttempt: true, events: true },
  });
  expect(payment).toMatchObject({
    status: "Paid",
    providerPaymentId: session.payment_id,
    currentAttempt: { state: "COMPLETED" },
    events: [{ type: "PAID", amount: 150 }],
  });
  expect(await prisma.notification.count({
    where: { relatedEntityId: payment.id, type: "PAYMENT_PAID" },
  })).toBe(1);
  expect(sendStudentNotificationEmail).toHaveBeenCalledTimes(1);
});

it("fails an expired session once and holds late success for review after retry", async () => {
  const session = await seedCheckout("expired");
  const paymentId = "pay-expired";
  const expired = { ...session, status: "EXPIRED" as const, payment_id: null };
  expect(await reconcileSession(expired)).toBe("inactive");
  expect(await reconcileSession(expired)).toBe("inactive");
  const failed = await prisma.payment.findUniqueOrThrow({
    where: { id: paymentId },
    include: { currentAttempt: true },
  });
  expect(failed).toMatchObject({
    status: "Failed",
    failureReason: "Checkout session expired",
    currentAttempt: { state: "INACTIVE" },
  });
  const replacement = await prisma.$transaction((tx) =>
    reserveAttempt(tx, paymentId, "GCASH", 0),
  );
  expect(replacement).not.toBe(session.reference_id);
  expect(await reconcileSession(session)).toBe("review");
  expect(await reconcileSession(session)).toBe("review");
  const payment = await prisma.payment.findUniqueOrThrow({
    where: { id: paymentId },
    include: { events: true },
  });
  expect(payment).toMatchObject({
    status: "Pending",
    currentAttemptId: replacement,
    paidAt: null,
    providerPaymentId: null,
  });
  expect(payment.events.map((event) => event.type).sort()).toEqual(["CHECKOUT_REVIEW", "FAILED"]);
  const notices = await prisma.notification.findMany({ where: { relatedEntityId: paymentId } });
  expect(notices).toMatchObject([{ type: "PAYMENT_FAILED" }]);
  expect(sendStudentNotificationEmail).toHaveBeenCalledTimes(1);
});

it("holds an amount mismatch for review and blocks cash confirmation", async () => {
  const session = await seedCheckout("mismatch");
  expect(await reconcileSession({ ...session, amount: 100 })).toBe("review");
  expect(await confirmPaymentPaid("pay-mismatch", cash)).toBe(false);
  const payment = await prisma.payment.findUniqueOrThrow({
    where: { id: "pay-mismatch" },
    include: { currentAttempt: true, events: true },
  });
  expect(payment).toMatchObject({
    status: "Pending",
    paidAt: null,
    currentAttempt: { state: "UNKNOWN" },
    events: [{ type: "AMOUNT_MISMATCH" }],
  });
  expect(sendStudentNotificationEmail).not.toHaveBeenCalled();
});

it("commits only one payment, event and notice for competing confirmations", async () => {
  await seedRequest("race");
  const paymentId = "pay-race";
  const results = await Promise.all([
    confirmPaymentPaid(paymentId, cash),
    confirmPaymentPaid(paymentId, cash),
  ]);
  expect(results.sort()).toEqual([false, true]);
  const payment = await prisma.payment.findUniqueOrThrow({
    where: { id: paymentId },
    include: { events: true },
  });
  expect(payment.status).toBe("Paid");
  expect(payment.events).toMatchObject([{ type: "PAID", amount: 150 }]);
  expect(await prisma.notification.count({
    where: { relatedEntityId: paymentId, type: "PAYMENT_PAID" },
  })).toBe(1);
  expect(sendStudentNotificationEmail).toHaveBeenCalledTimes(1);
});

it("rolls back the payment and notice when event persistence fails", async () => {
  await seedRequest("rollback");
  const paymentId = "pay-rollback";
  await prisma.$executeRaw`ALTER TABLE "paymentEvent" ADD CONSTRAINT reject_test_event
    CHECK ("paymentId" <> 'pay-rollback')`;
  try {
    await expect(confirmPaymentPaid(paymentId, cash)).rejects.toThrow(/reject_test_event/);
  } finally {
    await prisma.$executeRaw`ALTER TABLE "paymentEvent" DROP CONSTRAINT reject_test_event`;
  }
  const payment = await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
  expect(payment).toMatchObject({ status: "Pending", paidAt: null });
  expect(await prisma.notification.count({ where: { relatedEntityId: paymentId } })).toBe(0);
  expect(sendStudentNotificationEmail).not.toHaveBeenCalled();
  expect(await confirmPaymentPaid(paymentId, cash)).toBe(true);
});

it("saves the selected PM slot and prevents duplicate bookings", async () => {
  await seedRequest("pickup");
  const date = manilaToday();
  date.setUTCDate(date.getUTCDate() + 1);
  const key = date.toISOString().slice(0, 10);
  await prisma.appointmentDate.create({ data: { date } });
  const booked = await createAppointment("pickup", key, "PM");
  await expect(createAppointment("pickup", key, "AM")).rejects.toThrow(/already/);
  const request = await prisma.documentRequest.findUniqueOrThrow({
    where: { id: "pickup" },
    include: { appointment: true },
  });
  expect(request.appointmentId).toBe(booked.id);
  expect(request.appointment).toMatchObject({ date, timeSlot: "PM", status: "Scheduled" });
  expect(await prisma.notification.count({
    where: { relatedEntityId: booked.id, type: "APPOINTMENT_SCHEDULED" },
  })).toBe(1);
});

it("preserves a status change after an email timeout without sending twice", async () => {
  await seedRequest("mail");
  vi.mocked(sendDocumentRequestStatusEmail).mockResolvedValueOnce({
    sent: false, failure: "unconfirmed", reason: "Timeout",
  });
  const update = () => updateRequestStatus("mail", "Processing", 0);
  expect(await update()).toEqual({ success: true, emailSent: false, emailOutcome: "unconfirmed" });
  expect(await update()).toMatchObject({ emailOutcome: "unchanged" });
  expect(sendDocumentRequestStatusEmail).toHaveBeenCalledTimes(1);
  expect(await prisma.notification.count({
    where: { relatedEntityId: "mail", type: "PROCESSING" },
  })).toBe(1);
});
