import type { CheckoutAttempt, DocumentRequest, Payment } from "@/generated/prisma/client";
import { canStartCheckout } from "@/lib/payment-rules";

type Attempt = Pick<CheckoutAttempt, "state" | "providerSessionId" | "amount" | "revision" | "updatedAt">;

// cashConfirmed locks document edits after choosing cash. It is not a receipt.
export function canReleaseCheckout(
  payment: Pick<Payment, "reviewRequired" | "method" | "paidAt" | "providerCheckoutId" |
    "providerPaymentId" | "amount" | "status"> & { currentAttempt: Attempt | null },
  request: Pick<DocumentRequest, "status" | "revision">,
  now: number,
) {
  const attempt = payment.currentAttempt;
  return !!attempt && attempt.state === "UNKNOWN" && !attempt.providerSessionId &&
    !payment.reviewRequired && payment.method === "Online" && !payment.paidAt &&
    !payment.providerCheckoutId && !payment.providerPaymentId &&
    attempt.revision === request.revision && attempt.amount === payment.amount &&
    canStartCheckout(payment.status, request.status) &&
    now - attempt.updatedAt.getTime() >= 60_000;
}
