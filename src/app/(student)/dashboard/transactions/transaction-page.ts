import type { Appointment, DocumentRequest, Payment } from "@/generated/prisma/client";
import prisma from "@/lib/prisma";

const PAGE_SIZE = 10;

interface TrackerRow extends Pick<DocumentRequest,
  "id" | "referenceNumber" | "createdAt" | "status" | "declineReason" | "totalPrice" | "revision"
> {
  documents: string[];
  payment: Pick<Payment, "amount" | "status" | "channel" | "failureReason"> | null;
  appointment: Pick<Appointment, "id" | "timeSlot" | "status"> | null;
  pickupDate: Date | null;
}

export async function getTransactionPage(userId: string, value?: string | string[]) {
  const page = typeof value === "string" && /^[1-9]\d{0,8}$/.test(value) ? Number(value) : 1;
  const offset = (page - 1) * PAGE_SIZE;
  // Rank the student's entire history before paging. Only load related data
  // for this page and one extra row to detect whether Next is available.
  const rows = await prisma.$queryRaw<TrackerRow[]>`
    WITH requests AS (
      SELECT id, "referenceNumber", "createdAt", status, "declineReason", "totalPrice", revision,
        CASE status WHEN 'Ready' THEN 0 WHEN 'Processing' THEN 1 WHEN 'Pending' THEN 2
          ELSE 3 END AS priority
      FROM "documentRequest"
      WHERE "userId" = ${userId}
      ORDER BY priority, "createdAt" DESC, id DESC
      LIMIT ${PAGE_SIZE + 1} OFFSET ${offset}
    )
    SELECT r.id, r."referenceNumber", r."createdAt", r.status, r."declineReason", r."totalPrice", r.revision,
      ARRAY(
        SELECT d.name FROM "documentRequestItem" i
        JOIN "documentType" d ON d.id = i."documentTypeId"
        WHERE i."documentRequestId" = r.id ORDER BY d.name
      ) AS documents,
      CASE WHEN p.id IS NOT NULL THEN json_build_object(
        'amount', p.amount, 'status', p.status, 'channel', p.channel,
        'failureReason', p."failureReason"
      ) END AS payment,
      CASE WHEN a.id IS NOT NULL THEN json_build_object(
        'id', a.id, 'timeSlot', a."timeSlot", 'status', a.status
      ) END AS appointment,
      a.date AS "pickupDate"
    FROM requests r
    LEFT JOIN payment p ON p."documentRequestId" = r.id
    LEFT JOIN appointment a ON a."documentRequestId" = r.id
    ORDER BY r.priority, r."createdAt" DESC, r.id DESC
  `;
  return {
    page,
    hasNext: rows.length > PAGE_SIZE,
    requests: rows.slice(0, PAGE_SIZE).map(({ appointment, pickupDate, ...request }) => ({
      ...request,
      appointment: appointment && pickupDate ? { ...appointment, date: pickupDate } : null,
    })),
  };
}
