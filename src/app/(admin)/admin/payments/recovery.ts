"use server";

import { z } from "zod";
import { requireAdmin } from "@/lib/auth-guards";
import { recordPaymentEvent } from "@/lib/payment-events";
import { canStartCheckout } from "@/lib/payment-rules";
import { lockPayment } from "@/lib/payments";
import prisma from "@/lib/prisma";

const review = z.object({
  paymentId: z.string().min(1).max(128),
  attemptId: z.string().min(1).max(128),
  confirmed: z.literal(true),
});

export async function recoverCheckout(
  paymentId: string,
  attemptId: string,
  confirmed: boolean,
) {
  const { user } = await requireAdmin();
  const input = review.safeParse({ paymentId, attemptId, confirmed });
  if (!input.success) throw new Error("Confirm the Xendit check before allowing a retry.");

  await prisma.$transaction(async (tx) => {
    await lockPayment(tx, paymentId);
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: {
        currentAttempt: true,
        documentRequest: { select: { revision: true, status: true } },
        events: {
          where: { type: { in: ["CHECKOUT_REVIEW", "AMOUNT_MISMATCH"] } },
          select: { id: true },
          take: 1,
        },
      },
    });
    const attempt = payment?.currentAttempt;
    if (
      !payment || !attempt || attempt.id !== attemptId ||
      attempt.state !== "UNKNOWN" || attempt.providerSessionId ||
      payment.method !== "Online" || payment.cashConfirmed || payment.paidAt ||
      payment.providerCheckoutId || payment.providerPaymentId || payment.events.length ||
      attempt.revision !== payment.documentRequest.revision ||
      attempt.amount !== payment.amount ||
      !canStartCheckout(payment.status, payment.documentRequest.status)
    ) throw new Error("This checkout cannot be released. Review the latest payment history.");

    // Creation claims the attempt before the provider call (15s timeout).
    if (Date.now() - attempt.updatedAt.getTime() < 60_000) {
      throw new Error("Checkout may still be starting. Check Xendit again in a minute.");
    }
    const changed = await tx.checkoutAttempt.updateMany({
      where: { id: attemptId, paymentId, state: "UNKNOWN", providerSessionId: null },
      data: { state: "INACTIVE" },
    });
    if (!changed.count) throw new Error("Checkout changed. Refresh this payment.");
    await recordPaymentEvent(tx, {
      paymentId,
      type: "CHECKOUT_INACTIVE",
      source: "admin",
      actor: { type: "Admin", userId: user.id, name: user.name ?? user.email },
      amount: payment.amount,
      message: `Retry allowed after confirming no Xendit checkout or payment for ${attemptId}.`,
      metadata: { attemptId },
    });
  });
}
