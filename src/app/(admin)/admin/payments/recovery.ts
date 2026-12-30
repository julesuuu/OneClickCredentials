"use server";

import { z } from "zod";
import { requireAdmin } from "@/lib/auth-guards";
import { recordPaymentEvent } from "@/lib/payment-events";
import { canReleaseCheckout } from "@/lib/checkout-recovery";
import { cancellationActor, effectiveUserSnapshot } from "@/lib/appointment-cancellation";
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
  const session = await requireAdmin();
  const input = review.safeParse({ paymentId, attemptId, confirmed });
  if (!input.success) {
    return { success: false, error: "Confirm the Xendit check before allowing a retry." } as const;
  }

  const user = await cancellationActor(session);
  return prisma.$transaction(async (tx) => {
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
      payment.events.length || !canReleaseCheckout(payment, payment.documentRequest, Date.now())
    ) {
      return {
        success: false,
        error: "This checkout cannot be released. Review the latest payment history.",
      } as const;
    }

    const changed = await tx.checkoutAttempt.updateMany({
      where: { id: attemptId, paymentId, state: "UNKNOWN", providerSessionId: null },
      data: { state: "INACTIVE" },
    });
    if (!changed.count) {
      return { success: false, error: "Checkout changed. Refresh this payment." } as const;
    }
    await recordPaymentEvent(tx, {
      paymentId,
      type: "CHECKOUT_INACTIVE",
      source: "admin",
      actor: { type: "Admin", userId: user.id, name: user.name },
      amount: payment.amount,
      message: `Retry allowed after confirming no Xendit checkout or payment for ${attemptId}.`,
      metadata: { attemptId, ...effectiveUserSnapshot(user) },
    });
    return { success: true } as const;
  });
}
