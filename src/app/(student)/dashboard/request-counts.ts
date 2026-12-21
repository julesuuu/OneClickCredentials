import {
  PAYABLE_PAYMENT_STATUSES,
  UNPAYABLE_REQUEST_STATUSES,
} from "@/lib/payment-rules";
import prisma from "@/lib/prisma";

export async function getTransactionCount(userId: string) {
  // A request can be ready and still require payment. Count it only once.
  return prisma.documentRequest.count({
    where: {
      userId,
      status: { notIn: [...UNPAYABLE_REQUEST_STATUSES] },
      OR: [
        { status: "Ready" },
        {
          payment: {
            status: { in: [...PAYABLE_PAYMENT_STATUSES] },
            // Only pending cash is complete. SQL `<>` alone omits NULL channels.
            OR: [
              { status: { not: "Pending" } },
              { channel: null },
              { channel: { not: "CASH" } },
            ],
          },
        },
      ],
    },
  });
}
