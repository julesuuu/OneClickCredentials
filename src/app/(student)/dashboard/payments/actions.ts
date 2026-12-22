"use server";

import prisma from "@/lib/prisma";
import { requireStudent } from "@/lib/auth-guards";
import { isXenditChannel, type XenditChannel } from "@/lib/xendit";
import {
  checkCheckout,
  launchAttempt,
  reserveAttempt,
} from "@/lib/checkout-attempts";
import { lockPayment } from "@/lib/payments";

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
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function startOnlinePayment(
  paymentId: string,
  channel: XenditChannel,
  requestId: string,
  revision: number,
) {
  const session = await requireStudent();
  if (
    !isXenditChannel(channel) ||
    typeof paymentId !== "string" ||
    typeof requestId !== "string" ||
    !Number.isSafeInteger(revision)
  )
    throw new Error("Invalid checkout details.");
  const where = {
    id: paymentId,
    documentRequestId: requestId,
    documentRequest: { userId: session.user.id, revision },
  };
  const payment = await prisma.payment.findFirst({ where });
  if (!payment) throw new Error("Unauthorized");
  const statusPage = (attemptId: string) => {
    const url = new URL(
      "/dashboard/payments/success",
      process.env.NEXT_PUBLIC_BASE_URL,
    );
    url.search = new URLSearchParams({ paymentId, attemptId }).toString();
    return { checkoutUrl: url.href };
  };
  if (payment.currentAttemptId) {
    const state = await checkCheckout(
      paymentId,
      false,
      payment.currentAttemptId,
    );
    if (state === "COMPLETED") return statusPage(payment.currentAttemptId);
  }
  const reservation = await prisma.$transaction(async (tx) => {
    await lockPayment(tx, paymentId);
    const owned = await tx.payment.findFirst({ where });
    if (
      !owned ||
      owned.currentAttemptId !== payment.currentAttemptId ||
      owned.channel !== payment.channel
    ) {
      throw new Error("Refresh this request.");
    }
    if (owned.status === "Paid" && owned.currentAttemptId) {
      return { id: owned.currentAttemptId, paid: true };
    }
    return {
      id: await reserveAttempt(tx, paymentId, channel, revision),
      paid: false,
    };
  });
  const { id, paid } = reservation;
  if (paid) return statusPage(id);
  const checkoutUrl = await launchAttempt(id);
  if (!checkoutUrl) {
    const current = await prisma.payment.findFirst({ where });
    if (current?.status === "Paid" && current.currentAttemptId === id)
      return statusPage(id);
    throw new Error("Check payment status before retrying.");
  }
  return { checkoutUrl };
}
