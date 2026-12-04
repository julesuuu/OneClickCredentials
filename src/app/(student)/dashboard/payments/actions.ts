"use server";

import prisma from "@/lib/prisma";
import { requireStudent } from "@/lib/auth-guards";
import {
  CHANNEL_LABELS,
  CHANNEL_MAX_AMOUNT,
  cancelSession,
  createSession,
  getSession,
  isXenditChannel,
  type XenditChannel,
} from "@/lib/xendit";
import { canStartCheckout } from "@/lib/payment-rules";
import { buildExternalEventId, recordPaymentEvent } from "@/lib/payment-events";
import { summarizeDocuments } from "@/lib/request-documents";

export async function getMyPayments() {
  const session = await requireStudent();

  return prisma.payment.findMany({
    where: { documentRequest: { userId: session.user.id } },
    include: {
      documentRequest: {
        include: {
          items: { select: { documentType: { select: { name: true } } } },
        },
      },
      uploads: {
        select: { id: true, url: true, name: true, fileType: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function startOnlinePayment(
  paymentId: string,
  channel: XenditChannel,
) {
  const session = await requireStudent();

  if (!isXenditChannel(channel)) {
    throw new Error("Unsupported payment channel.");
  }

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      documentRequest: {
        include: {
          items: { select: { documentType: { select: { name: true } } } },
        },
      },
    },
  });

  if (!payment || payment.documentRequest.userId !== session.user.id) {
    throw new Error("Unauthorized");
  }

  if (!canStartCheckout(payment.status, payment.documentRequest.status)) {
    throw new Error("This payment is no longer payable.");
  }

  if (payment.amount > CHANNEL_MAX_AMOUNT[channel]) {
    throw new Error(
      `${CHANNEL_LABELS[channel]} supports payments up to \u20b1${CHANNEL_MAX_AMOUNT[channel].toLocaleString()}.`,
    );
  }

  const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL ?? "").replace(/\/$/, "");
  if (!baseUrl) {
    throw new Error("NEXT_PUBLIC_BASE_URL is not configured");
  }

  const successUrl = `${baseUrl}/dashboard/payments/success?paymentId=${payment.id}`;
  const cancelUrl = `${baseUrl}/dashboard/applications/${payment.documentRequestId}?step=payment`;

  if (payment.provider === "xendit" && payment.providerCheckoutId) {
    try {
      const existing = await getSession(payment.providerCheckoutId);

      if (
        existing.status === "ACTIVE" &&
        payment.channel === channel &&
        existing.payment_link_url
      ) {
        return { checkoutUrl: existing.payment_link_url };
      }

      if (existing.status === "COMPLETED") {
        return { checkoutUrl: successUrl };
      }

      if (existing.status === "ACTIVE") {
        await cancelSession(payment.providerCheckoutId);
      }
    } catch (error) {
      console.error("Could not reuse Xendit session", error);
    }
  }

  const documentSummary = summarizeDocuments(
    payment.documentRequest.items.map((item) => item.documentType.name),
  );

  const created = await createSession({
    paymentId: payment.id,
    amount: payment.amount,
    channel,
    description: documentSummary,
    successUrl,
    cancelUrl,
  });

  if (!created.payment_link_url) {
    throw new Error("Xendit did not return a checkout URL.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        provider: "xendit",
        channel,
        providerCheckoutId: created.payment_session_id,
        referenceNumber: payment.id,
        method: "Online",
        failureReason: null,
      },
    });

    await recordPaymentEvent(tx, {
      paymentId: payment.id,
      type: "CHECKOUT_STARTED",
      fromStatus: payment.status,
      toStatus: null,
      amount: payment.amount,
      actor: {
        type: "Student",
        userId: session.user.id,
        name: session.user.name ?? session.user.email,
      },
      source: "student_checkout",
      message: "Xendit checkout started.",
      metadata: {
        channel,
        paymentSessionId: created.payment_session_id,
        method: "Online",
      },
      externalEventId: buildExternalEventId(
        "checkout",
        created.payment_session_id,
      ),
    });
  });

  return { checkoutUrl: created.payment_link_url };
}
