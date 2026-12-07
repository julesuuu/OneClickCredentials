"use server";

import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guards";
import { canRefund, canTransitionToPaid } from "@/lib/payment-rules";
import { recordPaymentEvent } from "@/lib/payment-events";
import { confirmPaymentPaid } from "@/lib/payments";
import { sendStudentNotificationEmail } from "@/lib/email";
import { resolveRecipientEmail } from "@/lib/recipient-email";
import { summarizeDocuments } from "@/lib/request-documents";

export async function getAllPayments() {
  await requireAdmin();

  return prisma.payment.findMany({
    include: {
      documentRequest: {
        select: {
          id: true,
          referenceNumber: true,
          items: { select: { documentType: { select: { name: true } } } },
          totalPrice: true,
          status: true,
          user: {
            select: {
              email: true,
              studentProfile: {
                select: { fullName: true, studentNumber: true },
              },
            },
          },
        },
      },
      uploads: {
        select: { id: true, name: true, url: true, fileType: true },
      },
      events: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          type: true,
          fromStatus: true,
          toStatus: true,
          amount: true,
          actorType: true,
          actorName: true,
          message: true,
          createdAt: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function adminMarkPaymentPaid(paymentId: string) {
  const session = await requireAdmin();

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: { status: true },
  });

  if (!payment) throw new Error("Payment not found");
  if (!canTransitionToPaid(payment.status)) {
    throw new Error("This payment cannot be marked paid.");
  }

  const transitioned = await confirmPaymentPaid(
    paymentId,
    { method: "Cash" },
    {
      actor: {
        type: "Admin",
        userId: session.user.id,
        name: session.user.name ?? session.user.email,
      },
      source: "admin",
      message: "Marked paid manually by admin.",
      metadata: { manual: true },
    },
  );

  if (!transitioned) throw new Error("Payment could not be updated.");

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
              name: true,
              studentProfile: {
                select: { id: true, fullName: true, contactEmail: true },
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

  await prisma.$transaction(async (tx) => {
    const updated = await tx.payment.updateMany({
      where: { id: paymentId, status: "Paid" },
      data: { status: "Refunded" },
    });

    if (updated.count === 0) {
      throw new Error("Only paid payments can be refunded.");
    }

    const studentProfileId =
      payment.documentRequest.user.studentProfile?.id;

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
        userId: session.user.id,
        name: session.user.name ?? session.user.email,
      },
      source: "admin",
      message: "Refund recorded manually by admin.",
      metadata: { manual: true },
    });

    const scheduled = await tx.appointment.findUnique({
      where: { documentRequestId: payment.documentRequestId },
      select: { id: true, status: true },
    });

    if (scheduled?.status === "Scheduled") {
      await tx.appointment.update({
        where: { id: scheduled.id },
        data: { status: "Cancelled", notes: "Cancelled: payment refunded" },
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

  if (payment.documentRequest.user.email) {
    const documentName = documentSummary;
    await sendStudentNotificationEmail({
      to: resolveRecipientEmail(
        payment.documentRequest.user.studentProfile?.contactEmail,
        payment.documentRequest.user.email,
      ),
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
