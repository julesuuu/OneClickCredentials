import { isPaymentStepComplete } from "@/lib/appointment-rules";
import {
  canStartCheckout,
  PAYABLE_PAYMENT_STATUSES,
  UNPAYABLE_REQUEST_STATUSES,
} from "@/lib/payment-rules";
import prisma from "@/lib/prisma";

export async function getTransactionCount(userId: string) {
  // A request can be ready and still require payment. Count it only once.
  const candidates = await prisma.documentRequest.findMany({
    where: {
      userId,
      status: { notIn: [...UNPAYABLE_REQUEST_STATUSES] },
      OR: [
        { status: "Ready" },
        { payment: { status: { in: [...PAYABLE_PAYMENT_STATUSES] } } },
      ],
    },
    select: {
      status: true,
      payment: { select: { status: true, channel: true } },
    },
  });
  return candidates.filter(
    ({ payment, status }) =>
      status === "Ready" ||
      (payment &&
        canStartCheckout(payment.status, status) &&
        !isPaymentStepComplete({
          paymentStatus: payment.status,
          paymentChannel: payment.channel,
        })),
  ).length;
}
