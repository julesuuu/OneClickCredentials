"use server";

import prisma from "@/lib/prisma";
import { requireStudent } from "@/lib/auth-guards";
import { canStartCheckout } from "@/lib/payment-rules";
import { recordPaymentEvent } from "@/lib/payment-events";
import { lockPayment } from "@/lib/payments";
import { cashSelection, checkoutState } from "@/lib/request-confirmation";
import { checkCheckout } from "@/lib/checkout-attempts";
import type { CheckoutState } from "@/lib/request-rules";
import {
  availablePickupSlots,
  earliestBookableDate,
  formatDateKey,
  latestBookableDate,
} from "@/lib/appointment-rules";

export async function endCheckout(
  requestId: string,
  attemptId: string | null,
): Promise<CheckoutState> {
  if (typeof attemptId !== "string" || !attemptId)
    throw new Error("Checkout changed. Refresh this request.");
  return checkOwnedCheckout(requestId, attemptId);
}

export async function refreshCheckout(requestId: string): Promise<CheckoutState> {
  return checkOwnedCheckout(requestId);
}

async function checkOwnedCheckout(requestId: string, attemptToEnd?: string) {
  const { user } = await requireStudent();
  if (typeof requestId !== "string" || !requestId)
    throw new Error("Invalid request.");
  const request = await prisma.documentRequest.findFirst({
    where: { id: requestId, userId: user.id },
    select: {
      payment: {
        select: { id: true, currentAttemptId: true, providerCheckoutId: true },
      },
    },
  });
  if (!request?.payment) throw new Error("Request not found.");
  const payment = request.payment;
  if (attemptToEnd !== undefined && attemptToEnd !== payment.currentAttemptId)
    throw new Error("Checkout changed. Refresh this request.");
  if (!payment.currentAttemptId && payment.providerCheckoutId) return "UNKNOWN";
  return checkCheckout(payment.id, attemptToEnd !== undefined, payment.currentAttemptId);
}

export async function selectCashPayment(paymentId: string, revision = 0) {
  const session = await requireStudent();
  if (typeof paymentId !== "string" || !paymentId)
    throw new Error("Invalid payment.");

  const observed = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      documentRequest: { select: { userId: true, revision: true } },
    },
  });

  if (!observed || observed.documentRequest.userId !== session.user.id) {
    throw new Error("Unauthorized");
  }

  if (observed.documentRequest.revision !== revision)
    throw new Error("Refresh this request.");
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "studentProfile" WHERE "userId"=${session.user.id} FOR NO KEY UPDATE`;
    await lockPayment(tx, paymentId);
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: { currentAttempt: true, documentRequest: true },
    });
    if (
      !payment ||
      payment.documentRequest.userId !== session.user.id ||
      payment.documentRequest.revision !== revision ||
      payment.status !== observed.status ||
      payment.channel !== observed.channel ||
      payment.updatedAt.getTime() !== observed.updatedAt.getTime() ||
      payment.currentAttemptId !== observed.currentAttemptId ||
      !["NONE", "INACTIVE"].includes(checkoutState(payment)) ||
      !canStartCheckout(payment.status, payment.documentRequest.status)
    )
      throw new Error("Refresh this request and check the previous checkout.");
    if (
      payment.channel === "CASH" &&
      payment.cashConfirmed &&
      payment.status === "Pending"
    )
      return;
    await tx.payment.update({
      where: { id: payment.id },
      data: cashSelection,
    });

    await recordPaymentEvent(tx, {
      paymentId: payment.id,
      type: "METHOD_SELECTED",
      fromStatus: payment.status,
      toStatus: "Pending",
      amount: payment.amount,
      actor: {
        type: "Student",
        userId: session.user.id,
        name: session.user.name ?? session.user.email,
      },
      source: "student_flow",
      message: "Student selected cash at pickup.",
      metadata: { method: "Cash", channel: "CASH" },
    });
  });

  return { success: true };
}

const BUSY_PICKUP_THRESHOLD = 15;

export async function getAvailableAppointmentDates() {
  await requireStudent();

  const dates = await prisma.appointmentDate.findMany({
    where: {
      isOpen: true,
      date: { gte: earliestBookableDate(), lte: latestBookableDate() },
    },
    orderBy: { date: "asc" },
    select: { date: true },
  });

  if (!dates.length) return [];

  const counts = await prisma.appointment.groupBy({
    by: ["date", "timeSlot"],
    where: { status: "Scheduled", date: { in: dates.map((row) => row.date) } },
    _count: { _all: true },
  });
  const busySlotsByDate = new Map<string, string[]>();
  for (const { date, timeSlot, _count } of counts) {
    if (_count._all < BUSY_PICKUP_THRESHOLD) continue;
    const key = formatDateKey(date);
    busySlotsByDate.set(key, [...(busySlotsByDate.get(key) ?? []), timeSlot]);
  }
  const now = new Date();
  return dates.flatMap(({ date }) => {
    const key = formatDateKey(date);
    const slots = availablePickupSlots(key, now);
    return slots.length ? [{ date: key, slots, busySlots: busySlotsByDate.get(key) ?? [] }] : [];
  });
}
