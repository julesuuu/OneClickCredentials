import type { Appointment, DocumentRequest, Payment } from "@/generated/prisma/client";
import prisma from "@/lib/prisma";
import type { CheckoutState } from "@/lib/request-rules";

const PAGE_SIZE = 10;

interface TrackerRow extends Pick<DocumentRequest,
  "id" | "referenceNumber" | "createdAt" | "status" | "declineReason" | "totalPrice" | "revision"
> {
  documents: string[];
  fullName: string;
  studentNumber: string;
  payment: (Pick<Payment,
    "amount" | "status" | "channel" | "failureReason" | "currentAttemptId" | "providerCheckoutId" |
    "reviewRequired"
  > & { currentAttempt: { state: CheckoutState } | null }) | null;
  appointment: Pick<Appointment, "id" | "timeSlot" | "status"> | null;
  pickupDate: Date | null;
  pickupUpdatedAt: Date | null;
}

export async function getTransactionPage(userId: string, value?: string | string[]) {
  const page = typeof value === "string" && /^[1-9]\d{0,8}$/.test(value) ? Number(value) : 1;
  const offset = (page - 1) * PAGE_SIZE;
  // Rank the student's entire history before paging. Only load related data
  // for this page and one extra row to detect whether Next is available.
  const rows = await prisma.$queryRaw<TrackerRow[]>`
    WITH requests AS (
      SELECT id, "userId", "referenceNumber", "createdAt", status, "declineReason", "totalPrice", revision,
        CASE status WHEN 'Ready' THEN 0 WHEN 'Processing' THEN 1 WHEN 'Pending' THEN 2
          ELSE 3 END AS priority
      FROM "documentRequest"
      WHERE "userId" = ${userId}
      ORDER BY priority, "createdAt" DESC, id DESC
      LIMIT ${PAGE_SIZE + 1} OFFSET ${offset}
    )
    SELECT r.id, r."referenceNumber", r."createdAt", r.status, r."declineReason", r."totalPrice", r.revision,
      s."fullName", s."studentNumber",
      ARRAY(
        SELECT d.name FROM "documentRequestItem" i
        JOIN "documentType" d ON d.id = i."documentTypeId"
        WHERE i."documentRequestId" = r.id ORDER BY d.name
      ) AS documents,
      CASE WHEN p.id IS NOT NULL THEN json_build_object(
        'amount', p.amount, 'status', p.status, 'channel', p.channel,
        'failureReason', p."failureReason",
        'reviewRequired', p."reviewRequired",
        'currentAttemptId', p."currentAttemptId",
        'providerCheckoutId', p."providerCheckoutId",
        'currentAttempt', CASE WHEN ca.id IS NOT NULL THEN json_build_object('state', ca.state) END
      ) END AS payment,
      CASE WHEN a.id IS NOT NULL THEN json_build_object(
        'id', a.id, 'timeSlot', a."timeSlot", 'status', a.status
      ) END AS appointment,
      a.date AS "pickupDate", a."updatedAt" AS "pickupUpdatedAt"
    FROM requests r
    JOIN "studentProfile" s ON s."userId" = r."userId"
    LEFT JOIN payment p ON p."documentRequestId" = r.id
    LEFT JOIN "checkoutAttempt" ca ON ca.id = p."currentAttemptId" AND ca."paymentId" = p.id
    LEFT JOIN appointment a ON a."documentRequestId" = r.id
    ORDER BY r.priority, r."createdAt" DESC, r.id DESC
  `;
  return {
    page,
    hasNext: rows.length > PAGE_SIZE,
    requests: rows.slice(0, PAGE_SIZE).map(
      ({ appointment, pickupDate, pickupUpdatedAt, ...request }) => ({
        ...request,
        appointment: appointment && pickupDate && pickupUpdatedAt
          ? { ...appointment, date: pickupDate, updatedAt: pickupUpdatedAt }
          : null,
      }),
    ),
  };
}
