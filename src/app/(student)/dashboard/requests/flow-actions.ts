"use server";

import prisma from "@/lib/prisma";
import { requireStudent } from "@/lib/auth-guards";
import { canStartCheckout } from "@/lib/payment-rules";
import {
  buildExternalEventId,
  recordPaymentEvent,
} from "@/lib/payment-events";
import { cancelSession } from "@/lib/xendit";
import {
  earliestBookableDate,
  formatDateKey,
  latestBookableDate,
} from "@/lib/appointment-rules";

export async function selectCashPayment(paymentId: string) {
  const session = await requireStudent();

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      documentRequest: { select: { userId: true, status: true } },
    },
  });

  if (!payment || payment.documentRequest.userId !== session.user.id) {
    throw new Error("Unauthorized");
  }

  if (!canStartCheckout(payment.status, payment.documentRequest.status)) {
    throw new Error("This payment is no longer payable.");
  }

  if (payment.providerCheckoutId) {
    try {
      await cancelSession(payment.providerCheckoutId);
    } catch (error) {
      console.error("Could not cancel abandoned Xendit session", error);
    }
  }

  const fromStatus = payment.status;
  const toStatus = fromStatus === "Failed" ? "Pending" : fromStatus;

  await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        channel: "CASH",
        method: "Cash",
        failureReason: null,
        ...(fromStatus === "Failed" ? { status: "Pending" } : {}),
      },
    });

    await recordPaymentEvent(tx, {
      paymentId: payment.id,
      type: "METHOD_SELECTED",
      fromStatus,
      toStatus,
      amount: payment.amount,
      actor: {
        type: "Student",
        userId: session.user.id,
        name: session.user.name ?? session.user.email,
      },
      source: "student_flow",
      message: "Student selected cash at pickup.",
      metadata: { method: "Cash", channel: "CASH" },
      externalEventId: buildExternalEventId(
        "method",
        `${payment.id}:${fromStatus}`,
        "cash",
      ),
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
  return dates.map(({ date }) => {
    const key = formatDateKey(date);
    return { date: key, busySlots: busySlotsByDate.get(key) ?? [] };
  });
}
