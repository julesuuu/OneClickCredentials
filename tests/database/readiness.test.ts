import { setTimeout as delay } from "node:timers/promises";
import { render } from "@react-email/render";
import jsQR from "jsqr";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, expect, inject, it, vi } from "vitest";
import { getDashboardWork } from "@/app/(admin)/admin/dashboard-work-data";
import {
  findClaimRequest,
  rejectRequest,
  updateRequestStatus,
} from "@/app/(admin)/admin/requests/actions";
import {
  getAppointmentDates, setAppointmentDate, updateAppointmentStatus,
} from "@/app/(admin)/admin/appointments/actions";
import { scheduleClosureEmails } from "@/app/(admin)/admin/notification-email";
import {
  cancelAppointment,
  createAppointment,
  rescheduleAppointment,
} from "@/app/(student)/dashboard/appointments/actions";
import {
  cancelRequest,
  confirmRequest,
  getMyDocumentRequests,
} from "@/app/(student)/dashboard/requests/actions";
import { GET as notifications } from "@/app/api/notifications/route";
import { PATCH as readNotice } from "@/app/api/notifications/[id]/route";
import { formatDateOnly, manilaToday } from "@/lib/appointment-rules";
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
const transport = vi.hoisted(() => ({ single: vi.fn(), batch: vi.fn() }));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: transport.single };
    batch = { send: transport.batch };
  },
}));
const getSession = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/app/(admin)/admin/notification-email", () => ({
  scheduleClosureEmails: vi.fn(), scheduleNotificationEmail: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));

function signIn(id: string, role = "user") {
  getSession.mockResolvedValue({
    session: { userId: id, impersonatedBy: null },
    user: { id, role, name: id, email: `${id}@example.org`, emailVerified: true },
  });
}
vi.mock("@/lib/email", () => ({
  sendStudentNotificationEmail: vi.fn(),
  sendDocumentRequestStatusEmail: vi.fn(),
}));

beforeAll(async () => {
  await prisma.user.create({
    data: { id: "registrar", role: "admin", name: "Registrar", email: "registrar@example.org" },
  });
  for (const id of ["student", "other", "classmate"]) {
    await prisma.user.create({
      data: {
        id,
        role: "user",
        name: id,
        email: `${id}@example.org`,
        emailVerified: true,
        studentProfile: {
          create: {
            contactEmail: "unverified@example.org",
            fullName: "Test Student",
            studentNumber: `TEST-${id}`,
            isProfileComplete: true,
            gender: "X",
            birthDate: new Date("2000-01-01"),
            phoneNumber: "0",
            course: "Test",
            yearLevel: "1",
          },
        },
      },
    });
  }
  await prisma.documentType.create({ data: { id: "doc", name: "Transcript", price: 150 } });
});

beforeEach(() => {
  vi.clearAllMocks();
  signIn("registrar", "admin");
});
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

it("keeps urgent pickup details and counts consistent across dashboard previews", async () => {
  const now = new Date("2099-05-02T01:00:00Z");
  const empty = await getDashboardWork(now);
  expect(empty.pickups.rows).toEqual([]);
  const id = "dashboard-pickup";
  await seedRequest(id);
  await prisma.appointment.create({
    data: { documentRequestId: id, date: manilaToday(now), timeSlot: "PM" },
  });
  const { work, pickups } = await getDashboardWork(now);
  const request = {
    id, student: "Test Student", documents: ["Transcript"], payment: "₱150 due at pickup",
  };
  expect(work.rows.filter((row) => row.request.id === id)).toMatchObject([
    { kind: "not-ready", request, appointment: { timeSlot: "PM" } },
  ]);
  expect(pickups.rows).toMatchObject([{ request, booking: { timeSlot: "PM" }, review: true }]);
  expect(pickups.slots.find(({ slot }) => slot === "PM")).toMatchObject({
    scheduled: 1, notReady: 1, cash: 1,
  });
  await prisma.documentRequest.delete({ where: { id } });
});

it.each(["Processing", "Ready"])("blocks unpaid cash cancellation at %s without pickup", async (status) => {
  const id = `policy-${status}`;
  await seedRequest(id);
  await prisma.documentRequest.update({
    where: { id },
    data: { status, payment: { update: { cashConfirmed: true, method: "Cash" } } },
  });
  signIn("student");
  await expect(cancelRequest(id)).rejects.toThrow("no longer be cancelled");
  expect(await prisma.documentRequest.findUniqueOrThrow({
    where: { id }, include: { payment: { include: { events: true } } },
  })).toMatchObject({ status, payment: { status: "Pending", events: [] } });
  expect(await prisma.notification.count({ where: { relatedEntityId: id } })).toBe(0);
});

it.each(["request", "appointment", "race"])("releases a future pickup once: %s", async (via) => {
  const id = `release-${via}`;
  await seedRequest(id);
  const date = new Date("2099-04-20T00:00:00Z");
  const booking = await prisma.appointment.create({
    data: { documentRequestId: id, date, timeSlot: "PM" },
  });
  const release = () => updateRequestStatus(id, "Completed", 0);
  const pickup = (expectedUpdatedAt = booking.updatedAt.toISOString()) =>
    updateAppointmentStatus(booking.id, "Completed", { expectedUpdatedAt });
  await expect(pickup()).rejects.toThrow(/transition|ready/i);
  await prisma.documentRequest.update({
    where: { id }, data: { status: "Ready", appointmentId: booking.id },
  });
  await expect(pickup()).rejects.toThrow(/paid/i);
  await prisma.payment.update({ where: { documentRequestId: id }, data: { status: "Paid" } });
  expect(await pickup("2000-01-01T00:00:00.000Z")).toMatchObject({ success: false });
  await expect(updateRequestStatus(id, "Completed", 0, {
    id: booking.id, updatedAt: "2000-01-01T00:00:00.000Z",
  })).rejects.toThrow("Refresh");
  expect(await prisma.documentRequest.findUniqueOrThrow({ where: { id } }))
    .toMatchObject({ status: "Ready" });
  vi.mocked(sendDocumentRequestStatusEmail).mockResolvedValue({ sent: true, id: "release" });
  if (via === "race") {
    const results = await Promise.allSettled([release(), pickup()]);
    expect(results.some((r) => r.status === "fulfilled" && r.value.success)).toBe(true);
  } else {
    expect(await (via === "request" ? release() : pickup())).toMatchObject({ success: true });
  }
  expect(await release()).toMatchObject({ emailOutcome: "unchanged" });
  expect(await prisma.documentRequest.findUniqueOrThrow({
    where: { id }, include: { appointment: true },
  })).toMatchObject({ status: "Completed", appointment: { status: "Completed", date, timeSlot: "PM" } });
  expect(await prisma.notification.count({
    where: { relatedEntityId: { in: [id, booking.id] } },
  })).toBe(1);
  expect(sendDocumentRequestStatusEmail).toHaveBeenCalledTimes(1);
  expect(sendStudentNotificationEmail).not.toHaveBeenCalled();
});

it.each([null, "Cancelled", "No-show"])("preserves pickup history on release: %s", async (status) => {
  const id = `walk-in-${status}`;
  await seedRequest(id);
  await prisma.documentRequest.update({
    where: { id },
    data: { status: "Ready", payment: { update: { status: "Paid" } } },
  });
  if (status) {
    await prisma.appointment.create({
      data: { documentRequestId: id, date: manilaToday(), timeSlot: "AM", status },
    });
  }
  vi.mocked(sendDocumentRequestStatusEmail).mockResolvedValue({ sent: true, id });
  expect(await updateRequestStatus(id, "Completed", 0)).toMatchObject({ success: true });
  const booking = await prisma.appointment.findUnique({ where: { documentRequestId: id } });
  expect(booking?.status ?? null).toBe(status);
  expect(await prisma.notification.count({ where: { relatedEntityId: id } })).toBe(1);
});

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
  expect(sendStudentNotificationEmail).toHaveBeenCalledWith(
    expect.objectContaining({ to: "student@example.org" }),
  );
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

it.each(["book", "reschedule"])("rejects %s if the registrar closes the date first", async (mode) => {
  const id = `closure-${mode}`;
  await seedRequest(id);
  const target = manilaToday();
  target.setUTCDate(target.getUTCDate() + (mode === "book" ? 3 : 4));
  const key = target.toISOString().slice(0, 10);
  await setAppointmentDate(key, true);
  const original = mode === "reschedule"
    ? await prisma.appointment.create({
        data: { documentRequestId: id, date: manilaToday(), timeSlot: "AM" },
      })
    : null;
  const notices = await prisma.notification.count();
  signIn("student");

  // Pause the student at the request lock, after the initial reads. Close the
  // date on a separate connection before releasing the student transaction.
  const { pending } = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "documentRequest" WHERE id = ${id} FOR UPDATE`;
    const action = original
      ? rescheduleAppointment(original.id, key, "PM")
      : createAppointment(id, key, "PM");
    const pending = action.catch((error: unknown) => error);
    await vi.waitFor(async () => {
      const blocked = await tx.$queryRaw`
        SELECT DISTINCT pid FROM pg_locks
        WHERE NOT granted AND pg_backend_pid() = ANY(pg_blocking_pids(pid))`;
      expect(blocked).toHaveLength(1);
    }, { timeout: 2000, interval: 15 });
    signIn("registrar", "admin");
    await setAppointmentDate(key, false);
    return { pending };
  });

  expect(await pending).toEqual(new Error("That date is not open for pickup"));
  expect(await prisma.appointment.findUnique({ where: { documentRequestId: id } })).toEqual(original);
  expect(await prisma.notification.count()).toBe(notices);
  expect(sendStudentNotificationEmail).not.toHaveBeenCalled();

  await setAppointmentDate(key, true);
  signIn("student");
  const saved = original
    ? await rescheduleAppointment(original.id, key, "PM")
    : await createAppointment(id, key, "PM");
  expect(saved).toMatchObject({ date: target, timeSlot: "PM", status: "Scheduled" });
  expect(await prisma.notification.count()).toBe(notices + 1);
});

it("closes empty dates in one step and preserves bookings when requested", async () => {
  const date = manilaToday();
  date.setUTCDate(date.getUTCDate() + 11);
  const key = date.toISOString().slice(0, 10);
  await setAppointmentDate(key, true);
  expect(await setAppointmentDate(key, false)).toMatchObject({ success: true, cancelled: 0 });
  await setAppointmentDate(key, true);
  await seedRequest("keep-pickup");
  signIn("student");
  const booking = await createAppointment("keep-pickup", key, "AM");
  signIn("registrar", "admin");
  const review = await setAppointmentDate(key, false);
  if (review.success) throw new Error("Expected review");
  expect(review.count).toBe(1);
  expect(await prisma.appointmentDate.findUnique({ where: { date } })).toMatchObject({ isOpen: true });
  await setAppointmentDate(key, false, { mode: "keep", version: review.version });
  expect(await prisma.appointmentDate.findUnique({ where: { date } })).toMatchObject({ isOpen: false });
  expect(await prisma.appointment.findUnique({ where: { id: booking.id } })).toEqual(booking);
  expect(scheduleClosureEmails).not.toHaveBeenCalled();
});

it("reviews and cancels preserved pickups without ever reopening the date", async () => {
  const date = manilaToday();
  date.setUTCDate(date.getUTCDate() + 18);
  const key = date.toISOString().slice(0, 10);
  await setAppointmentDate(key, true);
  await seedRequest("preserved");
  await seedRequest("blocked");
  signIn("student");
  const booking = await createAppointment("preserved", key, "PM");
  signIn("registrar", "admin");
  const first = await setAppointmentDate(key, false);
  if (first.success) throw new Error("Expected review");
  await setAppointmentDate(key, false, { mode: "keep", version: first.version });
  const closed = await prisma.appointmentDate.findUniqueOrThrow({ where: { date } });
  expect(closed.isOpen).toBe(false);
  expect(await getAppointmentDates(key, key)).toMatchObject([{ hasPickups: true }]);
  const review = await setAppointmentDate(key, true);
  if (review.success) throw new Error("Reopening requires a decision");
  expect(await setAppointmentDate(key, "review")).toEqual(review);
  expect(review).toMatchObject({ closed: true, count: 1, students: 1 });
  expect(review.version).not.toBe(first.version);
  const cancel = { mode: "cancel" as const, version: review.version, reason: "Flooding" };
  await expect(setAppointmentDate(key, false, { ...cancel, reason: " " })).rejects.toThrow();
  expect(await setAppointmentDate(key, false, { ...cancel, version: first.version }))
    .toEqual(review);
  signIn("student");
  await expect(createAppointment("blocked", key, "AM")).rejects.toThrow("not open");
  signIn("registrar", "admin");
  expect(await setAppointmentDate(key, false, cancel)).toMatchObject({ cancelled: 1 });
  expect(await prisma.appointmentDate.findUnique({ where: { date } })).toEqual(closed);
  expect(await prisma.appointment.findUnique({ where: { id: booking.id } }))
    .toMatchObject({ status: "Cancelled", notes: "Cancelled by admin: Flooding" });
  expect(await getAppointmentDates(key, key)).toMatchObject([{ isOpen: false, hasPickups: false }]);
  await setAppointmentDate(key, false, cancel);
  expect(scheduleClosureEmails).toHaveBeenCalledOnce();
});

it("only reopens a closed date with pickups after explicit confirmation", async () => {
  const date = manilaToday();
  date.setUTCDate(date.getUTCDate() + 19);
  const key = date.toISOString().slice(0, 10);
  await seedRequest("reopen");
  await prisma.appointmentDate.create({ data: { date, isOpen: false } });
  const booking = await prisma.appointment.create({
    data: { date, timeSlot: "AM", documentRequestId: "reopen" },
  });
  const review = await setAppointmentDate(key, "review");
  if (review.success) throw new Error("Expected review");
  expect(await setAppointmentDate(key, true, { mode: "reopen", version: review.version }))
    .toMatchObject({ success: true, isOpen: true, cancelled: 0 });
  const stale = await setAppointmentDate(key, false, {
    mode: "cancel", version: review.version, reason: "Flooding",
  });
  expect(stale).toMatchObject({ success: false, closed: false });
  expect(await prisma.appointmentDate.findUnique({ where: { date } })).toMatchObject({ isOpen: true });
  expect(await prisma.appointment.findUnique({ where: { id: booking.id } })).toEqual(booking);
  expect(scheduleClosureEmails).not.toHaveBeenCalled();
});

it("keeps a closed date closed if the last student leaves during review", async () => {
  const date = manilaToday();
  date.setUTCDate(date.getUTCDate() + 20);
  const key = date.toISOString().slice(0, 10);
  await seedRequest("last-pickup");
  await prisma.appointmentDate.create({ data: { date, isOpen: false } });
  const booking = await prisma.appointment.create({
    data: { date, timeSlot: "PM", documentRequestId: "last-pickup" },
  });
  const review = await setAppointmentDate(key, "review");
  if (review.success) throw new Error("Expected review");
  signIn("student");
  await cancelAppointment(booking.id);
  signIn("registrar", "admin");
  expect(await setAppointmentDate(key, false, {
    mode: "cancel", version: review.version, reason: "Flooding",
  })).toMatchObject({ success: true, cancelled: 0, isOpen: false, hasPickups: false });
  expect(await setAppointmentDate(key, "review")).toMatchObject({ isOpen: false });
  expect(scheduleClosureEmails).not.toHaveBeenCalled();
});

it("requires a fresh review and reason, cancels scheduled pickups once and allows rebooking", async () => {
  const date = manilaToday();
  date.setUTCDate(date.getUTCDate() + 12);
  const key = date.toISOString().slice(0, 10);
  await setAppointmentDate(key, true);
  await seedRequest("suspension");
  await seedRequest("already-completed");
  await prisma.appointment.create({
    data: { documentRequestId: "already-completed", status: "Completed", date, timeSlot: "AM" },
  });
  signIn("student");
  const booking = await createAppointment("suspension", key, "AM");
  signIn("registrar", "admin");
  const first = await setAppointmentDate(key, false);
  if (first.success) throw new Error("Expected review");
  expect(first.count).toBe(1);
  const confirm = { mode: "cancel" as const, reason: "Class suspension", version: first.version };
  await expect(setAppointmentDate(key, false, { ...confirm, reason: "  " })).rejects.toThrow();
  signIn("student");
  await rescheduleAppointment(booking.id, key, "PM");
  signIn("registrar", "admin");
  const second = await setAppointmentDate(key, false, confirm);
  if (second.success) throw new Error("Expected updated review");
  expect(second.version).not.toBe(first.version);
  expect(scheduleClosureEmails).not.toHaveBeenCalled();
  const reviewed = { ...confirm, version: second.version };
  expect(await setAppointmentDate(key, false, reviewed)).toMatchObject({ success: true, cancelled: 1 });
  await setAppointmentDate(key, false, reviewed);
  expect(scheduleClosureEmails).toHaveBeenCalledOnce();
  expect(scheduleClosureEmails).toHaveBeenCalledWith([
    expect.objectContaining({ to: "student@example.org", reason: confirm.reason }),
  ]);
  expect(await prisma.notification.count({
    where: { relatedEntityId: booking.id, type: "APPOINTMENT_CANCELLED_BY_ADMIN" },
  })).toBe(1);
  expect(await prisma.documentRequest.findUnique({
    where: { id: "suspension" }, include: { appointment: true, payment: true },
  })).toMatchObject({
    status: "Pending", appointmentId: null, payment: { status: "Pending", amount: 150 },
    appointment: { status: "Cancelled", notes: expect.stringContaining(confirm.reason) },
  });
  expect(await prisma.appointment.findUnique({ where: { documentRequestId: "already-completed" } }))
    .toMatchObject({ status: "Completed" });
  const tomorrow = new Date(date);
  tomorrow.setUTCDate(date.getUTCDate() + 1);
  const next = tomorrow.toISOString().slice(0, 10);
  await setAppointmentDate(next, true);
  signIn("student");
  expect(await createAppointment("suspension", next, "AM")).toMatchObject({
    id: booking.id, status: "Scheduled", notes: null,
  });
});

it("rolls back the whole closure if a notice cannot be created, then groups by student", async () => {
  const date = manilaToday();
  date.setUTCDate(date.getUTCDate() + 14);
  const key = date.toISOString().slice(0, 10);
  await setAppointmentDate(key, true);
  for (const id of ["bulk-a", "bulk-b", "bulk-c"]) {
    await seedRequest(id);
    await prisma.appointment.create({
      data: { id, documentRequestId: id, date, timeSlot: "PM" },
    });
    await prisma.documentRequest.update({
      where: { id }, data: { appointmentId: id, userId: id === "bulk-c" ? "registrar" : "student" },
    });
  }
  // The registrar account has no student profile for the in-app notification.
  const initial = await setAppointmentDate(key, false);
  if (initial.success) throw new Error("Expected review");
  const cancel = { mode: "cancel" as const, version: initial.version, reason: "School closed" };
  await expect(setAppointmentDate(key, false, cancel)).rejects.toThrow("Student profile");
  expect(await prisma.appointmentDate.findUnique({ where: { date } })).toMatchObject({ isOpen: true });
  expect(await prisma.appointment.count({ where: { date, status: "Scheduled" } })).toBe(3);
  expect(await prisma.documentRequest.count({
    where: { id: { startsWith: "bulk-" }, appointmentId: { not: null } },
  })).toBe(3);
  expect(scheduleClosureEmails).not.toHaveBeenCalled();

  await prisma.documentRequest.update({ where: { id: "bulk-c" }, data: { userId: "classmate" } });
  const review = await setAppointmentDate(key, false, cancel);
  if (review.success) throw new Error("Expected review after recipient change");
  expect(review).toMatchObject({ count: 3, students: 2 });
  expect(await setAppointmentDate(key, false, { ...cancel, version: review.version }))
    .toMatchObject({ cancelled: 3 });
  expect(await prisma.notification.count({
    where: { relatedEntityId: { startsWith: "bulk-" }, message: { contains: cancel.reason } },
  })).toBe(2);
  const [emails] = vi.mocked(scheduleClosureEmails).mock.calls[0];
  expect(emails.map((mail) => [mail.to, mail.details?.length])).toEqual([
    ["student@example.org", 2], ["classmate@example.org", 1],
  ]);
});

it("reissues a scannable Ready pass after a suspension without changing a paid request", async () => {
  const id = "paid-suspension";
  const referenceNumber = "OCC-2026-8842";
  await seedRequest(id);
  await prisma.documentRequest.update({
    where: { id },
    data: { referenceNumber, status: "Ready", payment: { update: { status: "Paid" } } },
  });
  const payment = await prisma.payment.findUniqueOrThrow({ where: { documentRequestId: id } });
  const first = manilaToday();
  first.setUTCDate(first.getUTCDate() + 16);
  const next = new Date(first);
  next.setUTCDate(next.getUTCDate() + 1);
  const original = first.toISOString().slice(0, 10);
  const replacement = next.toISOString().slice(0, 10);
  await setAppointmentDate(original, true);
  await setAppointmentDate(replacement, true);
  signIn("student");
  const booking = await createAppointment(id, original, "AM");
  signIn("registrar", "admin");
  const review = await setAppointmentDate(original, false);
  if (review.success) throw new Error("Expected review");
  const reason = "Classes suspended due to flooding";
  await setAppointmentDate(original, false, { mode: "cancel", version: review.version, reason });
  const [notices] = vi.mocked(scheduleClosureEmails).mock.calls[0];
  signIn("student");
  await expect(createAppointment(id, original, "PM")).rejects.toThrow("not open");
  const updated = await createAppointment(id, replacement, "PM");
  expect(updated.id).toBe(booking.id);
  expect(await prisma.payment.findUnique({ where: { documentRequestId: id } })).toEqual(payment);
  expect(await prisma.documentRequest.findUnique({ where: { id } })).toMatchObject({
    status: "Ready", appointmentId: updated.id,
  });

  // Render the actual action payloads and intercept the provider before any network I/O.
  const email = await vi.importActual<typeof import("@/lib/email")>("@/lib/email");
  vi.stubEnv("RESEND_API_KEY", "test-only");
  vi.stubEnv("EMAIL_SENDER_ADDRESS", "registrar@example.org");
  transport.single.mockResolvedValue({ data: { id: "test" } });
  transport.batch.mockResolvedValue({ data: { errors: [] } });
  try {
    await email.sendClosureEmails(notices);
    const [[cancelled]] = transport.batch.mock.calls[0];
    const notice = await render(cancelled.react, { plainText: true });
    expect(notice).toContain(reason);
    expect(notice).toContain(referenceNumber);
    expect(notice).toContain("Track requests");
    const passes = vi.mocked(sendDocumentRequestStatusEmail).mock.calls;
    expect(passes).toHaveLength(2);
    await email.sendDocumentRequestStatusEmail(passes[1][0]);
    const [pass] = transport.single.mock.calls[0];
    expect(pass.to).toEqual(cancelled.to);
    const html = await render(pass.react);
    expect(html).toContain(formatDateOnly(next, {
      weekday: "long", month: "long", day: "numeric", year: "numeric",
    }));
    expect(html).toContain("PM Session");
    const [file] = pass.attachments;
    expect(html).toContain(`cid:${file.contentId}`);
    const { data, info } = await sharp(file.content).ensureAlpha().raw()
      .toBuffer({ resolveWithObject: true });
    const code = jsQR(new Uint8ClampedArray(data), info.width, info.height);
    expect(code).not.toBeNull();
    signIn("registrar", "admin");
    expect(await findClaimRequest(code!.data)).toEqual({ id });
  } finally {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("EMAIL_SENDER_ADDRESS", "");
  }
});

it("saves the selected PM slot and prevents duplicate bookings", async () => {
  signIn("student");
  await seedRequest("pickup");
  const date = manilaToday();
  date.setUTCDate(date.getUTCDate() + 1);
  const key = date.toISOString().slice(0, 10);
  await prisma.appointmentDate.create({ data: { date } });
  const booked = await createAppointment("pickup", key, "PM");
  expect(sendStudentNotificationEmail).toHaveBeenCalledWith(expect.objectContaining({
    to: "student@example.org",
    message: expect.stringContaining("Check that your request is marked Ready"),
  }));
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

it("uses persisted permissions even when the session still reports admin", async () => {
  await seedRequest("role");
  signIn("student", "admin");
  await expect(findClaimRequest("OCC-2026-0001")).rejects.toThrow("Forbidden");
  await expect(updateRequestStatus("role", "Processing", 0)).rejects.toThrow("Forbidden");
  signIn("registrar", "admin");
  await expect(cancelRequest("role")).rejects.toThrow("Forbidden");
  expect(await prisma.documentRequest.findUniqueOrThrow({ where: { id: "role" } }))
    .toMatchObject({ status: "Pending" });
});

it("keeps another student's requests, pickup and notifications private", async () => {
  await seedRequest("owner");
  const booking = await prisma.appointment.create({
    data: { documentRequestId: "owner", date: manilaToday(), timeSlot: "PM" },
  });
  vi.mocked(sendDocumentRequestStatusEmail).mockResolvedValueOnce({ sent: true, id: "owner" });
  await updateRequestStatus("owner", "Processing", 0);
  const notice = await prisma.notification.findFirstOrThrow({ where: { relatedEntityId: "owner" } });
  const read = () => readNotice(new Request("http://localhost/api/notifications/" + notice.id), {
    params: Promise.resolve({ id: notice.id }),
  });
  signIn("other");
  expect(await getMyDocumentRequests()).toEqual([]);
  await expect(cancelRequest("owner")).rejects.toThrow("Request not found");
  await expect(cancelAppointment(booking.id)).rejects.toThrow("Appointment not found");
  expect(await (await notifications()).json()).toEqual({ notifications: [], unreadCount: 0 });
  expect((await read()).status).toBe(404);
  expect(await prisma.notification.findUniqueOrThrow({ where: { id: notice.id } }))
    .toMatchObject({ isRead: false });
  signIn("student");
  expect((await read()).status).toBe(200);
  expect(await prisma.notification.findUniqueOrThrow({ where: { id: notice.id } }))
    .toMatchObject({ isRead: true });
});

it("checks current prices and availability before accepting concurrent submissions once", async () => {
  signIn("student");
  await prisma.documentType.create({
    data: { id: "grades", name: "Grades", price: 125, isActive: false },
  });
  const input = {
    expectedStudentId: "student", documentIds: ["grades"], prices: { grades: 125 },
    channel: "CASH" as const, submitToken: "grades-submit",
  };
  expect(await confirmRequest(input)).toMatchObject({ rejected: "documents", inactive: ["grades"] });
  await prisma.documentType.update({ where: { id: "grades" }, data: { isActive: true } });
  expect(await confirmRequest({ ...input, prices: { grades: 1 } })).toEqual({ review: { grades: 125 } });
  expect(await confirmRequest({ ...input, documentIds: ["grades", "grades"] }))
    .toEqual({ rejected: "invalid" });
  expect(await confirmRequest({ ...input, expectedStudentId: "other" }))
    .toEqual({ rejected: "account" });
  expect(await prisma.documentRequest.count({ where: { submitToken: input.submitToken } })).toBe(0);
  const [first, second] = await Promise.all([confirmRequest(input), confirmRequest(input)]);
  expect(first).toEqual(second);
  expect(first).toMatchObject({ requestId: expect.any(String), nextStep: "appointment" });
  expect(await confirmRequest({ ...input, submitToken: "another-tab" }))
    .toMatchObject({ rejected: "documents", overlap: ["grades"] });
  expect(await prisma.documentRequest.findMany({
    where: { items: { some: { documentTypeId: "grades" } } },
    include: { payment: true },
  })).toMatchObject([{ totalPrice: 125, payment: { amount: 125, status: "Pending" } }]);
  expect(sendStudentNotificationEmail).toHaveBeenCalledTimes(1);
  expect(sendStudentNotificationEmail).toHaveBeenCalledWith(
    expect.objectContaining({ to: "student@example.org" }),
  );
});

it("blocks cancellation and rejection during online checkout and after settlement", async () => {
  const session = await seedCheckout("locked");
  for (const status of ["Pending", "Paid"]) {
    signIn("student");
    await expect(cancelRequest("locked")).rejects.toThrow(/no longer be cancelled/);
    signIn("registrar", "admin");
    await expect(rejectRequest("locked", "Missing record", 0)).rejects.toThrow(/Refresh|paid/);
    expect(await prisma.documentRequest.findUniqueOrThrow({
      where: { id: "locked" }, include: { payment: true },
    })).toMatchObject({ status: "Pending", payment: { status } });
    if (status === "Pending") expect(await reconcileSession(session, "webhook")).toBe("paid");
  }
  expect(await prisma.notification.count({ where: { relatedEntityId: "locked" } })).toBe(0);
});

it("requires the student to release a scheduled slot before cancelling an unpaid request", async () => {
  signIn("student");
  await seedRequest("withdraw");
  const date = manilaToday();
  date.setUTCDate(date.getUTCDate() + 2);
  await prisma.appointmentDate.create({ data: { date } });
  const slot = await createAppointment("withdraw", date.toISOString().slice(0, 10), "AM");
  await expect(cancelRequest("withdraw")).rejects.toThrow("no longer be cancelled");
  await cancelAppointment(slot.id);
  await expect(cancelRequest("withdraw", 1)).rejects.toThrow("Refresh");
  expect(await cancelRequest("withdraw")).toEqual({ success: true });
  await expect(cancelRequest("withdraw")).rejects.toThrow("no longer be cancelled");
  expect(await prisma.documentRequest.findUniqueOrThrow({
    where: { id: "withdraw" },
    include: { appointment: true, payment: { include: { events: true } } },
  })).toMatchObject({
    status: "Cancelled",
    appointmentId: null,
    appointment: { status: "Cancelled" },
    payment: { status: "Cancelled", events: [{ type: "CANCELLED" }] },
  });
  expect(await prisma.notification.count({
    where: { relatedEntityId: "withdraw", type: "CANCELLED" },
  })).toBe(1);
});

it("rejects an unpaid request only with a reason and releases the booking", async () => {
  const id = "decline";
  await seedRequest(id);
  const booking = await prisma.appointment.create({
    data: { documentRequestId: id, date: manilaToday(), timeSlot: "AM" },
  });
  await prisma.documentRequest.update({ where: { id }, data: { appointmentId: booking.id } });
  await expect(rejectRequest(id, "   ", 0)).rejects.toThrow("reason");
  vi.mocked(sendDocumentRequestStatusEmail).mockResolvedValueOnce({ sent: true, id });
  await rejectRequest(id, "  Missing record  ", 0);
  expect(await prisma.documentRequest.findUniqueOrThrow({
    where: { id }, include: { appointment: true, payment: true },
  })).toMatchObject({
    status: "Rejected", declineReason: "Missing record", appointmentId: null,
    payment: { status: "Cancelled" }, appointment: { status: "Cancelled" },
  });
  const notices = await prisma.notification.findMany({
    where: { relatedEntityId: { in: [id, booking.id] } },
    select: { type: true }, orderBy: { type: "asc" },
  });
  expect(notices).toEqual([{ type: "APPOINTMENT_CANCELLED" }, { type: "REJECTED" }]);
  expect(sendDocumentRequestStatusEmail).toHaveBeenCalledTimes(1);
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
  expect(sendDocumentRequestStatusEmail).toHaveBeenCalledWith(
    expect.objectContaining({ to: "student@example.org" }),
  );
  expect(await prisma.notification.count({
    where: { relatedEntityId: "mail", type: "PROCESSING" },
  })).toBe(1);
});
