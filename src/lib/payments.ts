import type { Prisma } from "@/generated/prisma/client";
import prisma from "@/lib/prisma";
import {
  canStartCheckout,
  canTransitionToFailed,
  canTransitionToPaid,
  PAYABLE_PAYMENT_STATUSES,
} from "@/lib/payment-rules";
import {
  recordPaymentEvent,
  type PaymentActor,
  type PaymentEventSource,
} from "@/lib/payment-events";
import { sendStudentNotificationEmail } from "@/lib/email";
import { resolveRecipientEmail } from "@/lib/recipient-email";
import { summarizeDocuments } from "@/lib/request-documents";

interface ConfirmPaidInput {
  expectedAmount?: number;
  providerPaymentId?: string | null;
  paymentMethodType?: string | null;
  method?: "Cash" | "Online";
  paidAt?: Date;
}

export interface PaymentTransitionContext {
  actor?: PaymentActor;
  source?: PaymentEventSource;
  externalEventId?: string | null;
  message?: string | null;
  metadata?: Prisma.InputJsonValue;
}

export interface AmountMismatchInput {
  expectedAmount: number;
  receivedAmount: number;
  currency: string;
  source: "webhook" | "return_page";
  externalEventId: string;
  metadata?: Prisma.InputJsonValue;
}

const paymentContextSelect = {
  reviewRequired: true,
  status: true,
  amount: true,
  channel: true,
  currentAttempt: { select: { state: true } },
  documentRequest: {
    select: {
      status: true,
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
} satisfies Prisma.PaymentSelect;

async function getPaymentContext(
  tx: Prisma.TransactionClient,
  paymentId: string,
) {
  return tx.payment.findUnique({
    where: { id: paymentId },
    select: paymentContextSelect,
  });
}

// Match confirmation's request → payment lock order before reading mutable state.
export async function lockPayment(
  tx: Prisma.TransactionClient,
  paymentId: string,
) {
  await tx.$queryRaw`SELECT id FROM "documentRequest" WHERE id =
    (SELECT "documentRequestId" FROM "payment" WHERE id = ${paymentId}) FOR UPDATE`;
  await tx.$queryRaw`SELECT id FROM "payment" WHERE id = ${paymentId} FOR UPDATE`;
}

export async function confirmPaymentPaid(
  paymentId: string,
  details: ConfirmPaidInput = {},
  context: PaymentTransitionContext = {},
): Promise<boolean> {
  const result = await prisma.$transaction(async (tx) => {
    await lockPayment(tx, paymentId);
    return markPaid(tx, paymentId, details, context);
  });
  return notifyPaid(result);
}

export async function markPaid(
  tx: Prisma.TransactionClient,
  paymentId: string,
  details: ConfirmPaidInput = {},
  context: PaymentTransitionContext = {},
) {
  const payment = await getPaymentContext(tx, paymentId);

  if (
    !payment ||
    payment.reviewRequired ||
    !canTransitionToPaid(payment.status) ||
    !canStartCheckout(payment.status, payment.documentRequest.status) ||
    (details.method === "Cash" &&
      (details.expectedAmount !== payment.amount ||
        (payment.currentAttempt &&
          payment.currentAttempt.state !== "INACTIVE")))
  ) {
    return { transitioned: false as const };
  }

  const updated = await tx.payment.updateMany({
    where: { id: paymentId, status: { in: ["Pending", "Failed"] } },
    data: {
      status: "Paid",
      paidAt: details.paidAt ?? new Date(),
      providerPaymentId: details.providerPaymentId ?? undefined,
      paymentMethodType: details.paymentMethodType ?? undefined,
      method: details.method ?? "Online",
      ...(details.method === "Cash" && { channel: "CASH", paymentMethodType: null }),
      failureReason: null,
    },
  });

  if (updated.count === 0) {
    return { transitioned: false as const };
  }

  const studentProfileId =
    payment.documentRequest.user.studentProfile?.id ?? null;
  const documentName = summarizeDocuments(
    payment.documentRequest.items.map((item) => item.documentType.name),
  );

  if (studentProfileId) {
    await tx.notification.create({
      data: {
        studentProfileId,
        title: "Payment Received",
        message: `Your payment of ₱${payment.amount.toLocaleString()} for ${documentName} has been confirmed.`,
        type: "PAYMENT_PAID",
        relatedEntityType: "payment",
        relatedEntityId: paymentId,
      },
    });
  }

  await recordPaymentEvent(tx, {
    paymentId,
    type: "PAID",
    fromStatus: payment.status,
    toStatus: "Paid",
    amount: payment.amount,
    actor: context.actor ?? { type: "System" },
    source: context.source ?? "system",
    message: context.message ?? "Payment confirmed.",
    metadata: context.metadata,
    externalEventId: context.externalEventId ?? null,
  });

  return {
    transitioned: true as const,
    email: resolveRecipientEmail(payment.documentRequest.user),
    studentName:
      payment.documentRequest.user.studentProfile?.fullName ??
      payment.documentRequest.user.name ??
      "Student",
    amount: payment.amount,
    documentName,
    method: details.method ?? "Online",
  };
}

export async function notifyPaid(result: Awaited<ReturnType<typeof markPaid>>) {
  if (!result.transitioned) {
    return false;
  }

  if (result.email) {
    await sendStudentNotificationEmail({
      to: result.email,
      studentName: result.studentName,
      subject: `Payment Received: ${result.documentName}`,
      title: "Payment Received",
      message: `Your payment of ₱${result.amount.toLocaleString()} for ${result.documentName} has been confirmed.`,
      tone: "success",
      badgeText: "Paid",
      details: [
        { label: "Document", value: result.documentName },
        { label: "Amount", value: `₱${result.amount.toLocaleString()}` },
        { label: "Method", value: result.method },
      ],
      actionLabel: "View Payments",
      actionPath: "/dashboard/transactions",
    });
  }

  return true;
}

export async function confirmPaymentFailed(
  paymentId: string,
  reason?: string | null,
  context: PaymentTransitionContext = {},
): Promise<boolean> {
  const result = await prisma.$transaction(async (tx) => {
    await lockPayment(tx, paymentId);
    return markFailed(tx, paymentId, reason, context);
  });
  return notifyFailed(result);
}

function failedPaymentMessage(documentName: string) {
  return `We couldn't confirm your payment for ${documentName}. ` +
    "Check your wallet or bank account. If you were charged or are unsure, " +
    "contact the registrar before paying again.";
}

export async function markFailed(
  tx: Prisma.TransactionClient,
  paymentId: string,
  reason?: string | null,
  context: PaymentTransitionContext = {},
) {
  const payment = await getPaymentContext(tx, paymentId);

  if (
    !payment ||
    payment.reviewRequired ||
    payment.channel === "CASH" ||
    !canTransitionToFailed(payment.status)
  ) {
    return { transitioned: false as const };
  }

  const failureReason = reason ?? "Payment failed";

  const updated = await tx.payment.updateMany({
    where: { id: paymentId, status: "Pending" },
    data: {
      status: "Failed",
      failureReason,
    },
  });

  if (updated.count === 0) {
    return { transitioned: false as const };
  }

  const studentProfileId =
    payment.documentRequest.user.studentProfile?.id ?? null;
  const documentName = summarizeDocuments(
    payment.documentRequest.items.map((item) => item.documentType.name),
  );

  if (studentProfileId) {
    await tx.notification.create({
      data: {
        studentProfileId,
        title: "Payment Failed",
        message: failedPaymentMessage(documentName),
        type: "PAYMENT_FAILED",
        relatedEntityType: "payment",
        relatedEntityId: paymentId,
      },
    });
  }

  await recordPaymentEvent(tx, {
    paymentId,
    type: "FAILED",
    fromStatus: payment.status,
    toStatus: "Failed",
    amount: payment.amount,
    actor: context.actor ?? { type: "System" },
    source: context.source ?? "system",
    message: context.message ?? failureReason,
    metadata: context.metadata,
    externalEventId: context.externalEventId ?? null,
  });

  return {
    transitioned: true as const,
    email: resolveRecipientEmail(payment.documentRequest.user),
    studentName:
      payment.documentRequest.user.studentProfile?.fullName ??
      payment.documentRequest.user.name ??
      "Student",
    amount: payment.amount,
    documentName,
    failureReason,
  };
}

export async function notifyFailed(
  result: Awaited<ReturnType<typeof markFailed>>,
) {
  if (!result.transitioned) {
    return false;
  }

  if (result.email) {
    await sendStudentNotificationEmail({
      to: result.email,
      studentName: result.studentName,
      subject: `Payment Failed: ${result.documentName}`,
      title: "Payment Failed",
      message: failedPaymentMessage(result.documentName),
      tone: "danger",
      badgeText: "Failed",
      details: [
        { label: "Document", value: result.documentName },
        { label: "Amount", value: `₱${result.amount.toLocaleString()}` },
      ],
      reason: result.failureReason,
      actionLabel: "View Transactions",
      actionPath: "/dashboard/transactions",
    });
  }

  return true;
}

export async function recordAmountMismatch(
  paymentId: string,
  input: AmountMismatchInput,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    await lockPayment(tx, paymentId);
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      select: { status: true, amount: true, failureReason: true, reviewRequired: true },
    });

    if (
      !payment ||
      !(PAYABLE_PAYMENT_STATUSES as readonly string[]).includes(payment.status)
    ) {
      return false;
    }

    const reason = `Amount mismatch: expected ${input.expectedAmount} PHP, received ${input.receivedAmount} PHP`;

    if (!payment.reviewRequired || payment.failureReason !== reason) {
      await tx.payment.update({
        where: { id: paymentId },
        data: { failureReason: reason, reviewRequired: true },
      });
    }

    await recordPaymentEvent(tx, {
      paymentId,
      type: "AMOUNT_MISMATCH",
      fromStatus: payment.status,
      toStatus: null,
      amount: payment.amount,
      actor: {
        type: input.source === "webhook" ? "Xendit" : "System",
      },
      source: input.source,
      message: reason,
      metadata: input.metadata,
      externalEventId: input.externalEventId,
    });

    return true;
  });
}
