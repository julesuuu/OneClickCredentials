"use server";

import prisma from "@/lib/prisma";
import {
  cancellationActor,
  cancellationData,
  effectiveUserSnapshot,
} from "@/lib/appointment-cancellation";
import { requireAdmin } from "@/lib/auth-guards";
import { canRefund, canTransitionToPaid } from "@/lib/payment-rules";
import { recordPaymentEvent } from "@/lib/payment-events";
import { confirmPaymentPaid, lockPayment } from "@/lib/payments";
import { scheduleNotificationEmail } from "../notification-email";
import { resolveRecipientEmail } from "@/lib/recipient-email";
import { summarizeDocuments } from "@/lib/request-documents";

export async function adminMarkPaymentPaid(paymentId: string, expectedAmount: number) {
  const session = await requireAdmin();

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: { status: true },
  });

  if (!payment) throw new Error("Payment not found");
  if (!canTransitionToPaid(payment.status)) {
    throw new Error("This payment cannot be marked paid.");
  }

  const actor = await cancellationActor(session);
  const transitioned = await confirmPaymentPaid(
    paymentId,
    { method: "Cash", expectedAmount },
    {
      actor: {
        type: "Admin",
        userId: actor.id,
        name: actor.name,
      },
      source: "admin",
      message: "Marked paid manually by admin.",
      metadata: { manual: true, ...effectiveUserSnapshot(actor) },
    },
  );

  if (!transitioned) throw new Error("Refresh the amount and verify that checkout has ended.");

  return { success: true };
}

export async function adminMarkPaymentRefunded(paymentId: string) {
  const session = await requireAdmin();

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      documentRequest: {
        select: {
          referenceNumber: true,
          items: { select: { documentType: { select: { name: true } } } },
          user: {
            select: {
              email: true,
              emailVerified: true,
              name: true,
              studentProfile: {
                select: { id: true, fullName: true },
              },
            },
          },
        },
      },
    },
  });

  if (!payment) throw new Error("Payment not found");
  if (!canRefund(payment.status)) {
    throw new Error("Only paid payments can be refunded.");
  }

  const documentSummary = summarizeDocuments(
    payment.documentRequest.items.map((item) => item.documentType.name),
  );

  const actor = await cancellationActor(session);
  await prisma.$transaction(async (tx) => {
    await lockPayment(tx, paymentId);
    const updated = await tx.payment.updateMany({
      where: { id: paymentId, status: "Paid", reviewRequired: false },
      data: { status: "Refunded" },
    });

    if (updated.count === 0) {
      throw new Error("Only paid payments can be refunded.");
    }

    await tx.documentRequest.updateMany({
      where: {
        id: payment.documentRequestId,
        status: { notIn: ["Completed", "Rejected", "Cancelled"] },
      },
      data: { status: "Cancelled" },
    });

    const studentProfileId = payment.documentRequest.user.studentProfile?.id;

    if (studentProfileId) {
      await tx.notification.create({
        data: {
          studentProfileId,
          title: "Payment Refunded",
          message: `Your payment of ₱${payment.amount.toLocaleString()} for ${documentSummary} has been refunded.`,
          type: "PAYMENT_REFUNDED",
          relatedEntityType: "payment",
          relatedEntityId: paymentId,
        },
      });
    }

    await recordPaymentEvent(tx, {
      paymentId,
      type: "REFUNDED",
      fromStatus: "Paid",
      toStatus: "Refunded",
      amount: payment.amount,
      actor: {
        type: "Admin",
        userId: actor.id,
        name: actor.name,
      },
      source: "admin",
      message: "Refund recorded manually by admin.",
      metadata: { manual: true, ...effectiveUserSnapshot(actor) },
    });

    const scheduled = await tx.appointment.findUnique({
      where: { documentRequestId: payment.documentRequestId },
      select: { id: true, status: true },
    });

    if (scheduled?.status === "Scheduled") {
      const cancelled = await tx.appointment.update({
        where: { id: scheduled.id, status: "Scheduled" },
        data: { status: "Cancelled", notes: "Cancelled: payment refunded" },
      });
      await tx.appointmentCancellation.create({
        data: cancellationData(cancelled, actor, "PAYMENT_REFUND"),
      });

      await tx.documentRequest.update({
        where: { id: payment.documentRequestId },
        data: { appointmentId: null },
      });

      if (studentProfileId) {
        await tx.notification.create({
          data: {
            studentProfileId,
            title: "Appointment Cancelled",
            message: `Your appointment for ${documentSummary} was cancelled because the payment was refunded.`,
            type: "APPOINTMENT_CANCELLED",
            relatedEntityType: "appointment",
            relatedEntityId: scheduled.id,
          },
        });
      }
    }
  });

  const to = resolveRecipientEmail(payment.documentRequest.user);
  if (to) {
    const documentName = documentSummary;
    scheduleNotificationEmail({
      to,
      studentName:
        payment.documentRequest.user.studentProfile?.fullName ??
        payment.documentRequest.user.name ??
        "Student",
      subject: `Payment Refunded: ${documentName}`,
      title: "Payment Refunded",
      message: `Your payment of ₱${payment.amount.toLocaleString()} for ${documentName} has been refunded.`,
      tone: "info",
      badgeText: "Refunded",
      details: [
        { label: "Reference", value: payment.documentRequest.referenceNumber },
        { label: "Document", value: documentName },
        { label: "Amount", value: `₱${payment.amount.toLocaleString()}` },
      ],
      actionLabel: "View Payments",
      actionPath: "/dashboard/transactions",
    });
  }

  return { success: true };
}
