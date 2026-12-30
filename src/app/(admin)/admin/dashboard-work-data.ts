import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import prisma from "@/lib/prisma";
import { checkoutState } from "@/lib/request-rules";
import { todayKeyInManila } from "@/lib/appointment-rules";
import { upcomingTimeSlots } from "./today-pickups";
import { paymentContext, WORK_PREVIEW_LIMIT, workPreview } from "./work-queue";
import {
  cashDue,
  checkoutReview,
  pickupFilters,
  pickupReviewFilter,
  pickupSlots,
  workQueueGroups,
} from "./work-queue-filters";

const bookingSelect = { id: true, date: true, timeSlot: true, status: true } as const;
const recordSelect = {
  id: true,
  referenceNumber: true,
  status: true,
  createdAt: true,
  user: { select: { name: true, studentProfile: { select: { fullName: true } } } },
  items: { select: { documentType: { select: { name: true } } } },
  payment: {
    select: {
      amount: true,
      reviewRequired: true,
      channel: true,
      method: true,
      status: true,
      currentAttemptId: true,
      currentAttempt: { select: { state: true } },
      providerCheckoutId: true,
    },
  },
} satisfies Prisma.DocumentRequestSelect;

const requestOrder: Prisma.DocumentRequestOrderByWithRelationInput[] = [
  { createdAt: "asc" }, { id: "asc" },
];
const pickupOrder: Prisma.AppointmentOrderByWithRelationInput[] = [
  { timeSlot: "asc" }, { documentRequest: { createdAt: "asc" } }, { id: "asc" },
];

function displayRecord(record: Prisma.DocumentRequestGetPayload<{ select: typeof recordSelect }>) {
  const { user, items, payment, ...request } = record;
  return {
    ...request,
    student: user.studentProfile?.fullName || user.name,
    documents: items.map((item) => item.documentType.name),
    payment: payment?.reviewRequired ? "Checkout needs verification" : paymentContext(payment && {
      amount: payment.amount,
      channel: payment.channel,
      method: payment.method,
      status: payment.status,
      checkout: checkoutState(payment),
      hasAttempt: !!payment.currentAttemptId && !!payment.currentAttempt,
    }),
  };
}

export async function getDashboardWork(now: Date) {
  const { today, notReadyToday, exceptions } = pickupFilters(now);
  const review = pickupReviewFilter(now);
  const groups = workQueueGroups(now);
  const countSlots = (where: Prisma.AppointmentWhereInput) => prisma.appointment.groupBy({
    by: ["timeSlot"],
    where: { AND: [today, where] },
    _count: { _all: true },
  });
  const pickupPreview = (where: Prisma.AppointmentWhereInput) => prisma.appointment.findMany({
    where: { AND: [today, where] },
    orderBy: pickupOrder,
    take: WORK_PREVIEW_LIMIT,
    select: { ...bookingSelect, documentRequest: { select: recordSelect } },
  });
  const requestWindows = groups.map(({ where, byPickup }) => prisma.documentRequest.findMany({
    where,
    orderBy: byPickup
      ? [{ appointment: { date: "asc" } }, { appointment: { timeSlot: "asc" } }, ...requestOrder]
      : requestOrder,
    take: WORK_PREVIEW_LIMIT,
    select: { ...recordSelect, appointment: { select: bookingSelect } },
  }));

  // Batch aggregates and ordered windows on one snapshot. Counts never depend
  // on how many rows fit in a preview or on a write between separate reads.
  const [
    counts, ready, notReady, cash, needsReview,
    urgentPickups, reviewPickups, routinePickups,
    checkoutCount, pickupReviewCount, ...groupResults
  ] = await prisma.$transaction([
    countSlots({}),
    countSlots({ documentRequest: { status: "Ready" } }),
    countSlots({ documentRequest: { status: { in: ["Pending", "Processing"] } } }),
    countSlots({ documentRequest: { payment: { is: cashDue } } }),
    countSlots(review),
    pickupPreview(notReadyToday),
    pickupPreview({ AND: [exceptions, { NOT: notReadyToday }] }),
    pickupPreview({ NOT: review }),
    prisma.documentRequest.count({ where: checkoutReview }),
    prisma.appointment.count({ where: review }),
    ...groups.map(({ where }) => prisma.documentRequest.count({ where })),
    ...requestWindows,
  ], {
    isolationLevel: "RepeatableRead",
    // The queue's sequential reads can exceed five seconds over remote Postgres.
    // Limit the extra time to this read-only dashboard snapshot.
    timeout: 15_000,
  });

  const preview = workPreview(groups.map(({ kind }, index) => {
    const count = groupResults[index];
    const rows = groupResults[index + groups.length];
    if (typeof count !== "number" || !Array.isArray(rows)) {
      throw new Error("Unexpected dashboard work queue query result");
    }
    return { kind, count, rows };
  }));
  const countSlot = (rows: typeof counts, slot: string) =>
    rows.find((row) => row.timeSlot === slot)?._count._all ?? 0;
  const otherSlots = counts
    .filter(({ timeSlot }) => timeSlot !== "AM" && timeSlot !== "PM")
    .reduce((total, row) => total + row._count._all, 0);

  return {
    date: todayKeyInManila(now),
    work: {
      ...preview,
      checkoutCount,
      pickupReviewCount,
      rows: preview.rows.map(({ kind, request: { appointment, ...request } }) => ({
        kind,
        request: displayRecord(request),
        appointment: appointment?.status === "Scheduled" ? appointment : null,
      })),
    },
    pickups: {
      total: counts.reduce((total, row) => total + row._count._all, 0),
      upcoming: upcomingTimeSlots(now).some((slot) => countSlot(counts, slot) > 0),
      otherSlots,
      slots: pickupSlots.map((slot) => ({
        slot,
        scheduled: countSlot(counts, slot),
        ready: countSlot(ready, slot),
        notReady: countSlot(notReady, slot),
        cash: countSlot(cash, slot),
        review: countSlot(needsReview, slot),
      })),
      rows: [...urgentPickups, ...reviewPickups, ...routinePickups]
        .slice(0, WORK_PREVIEW_LIMIT)
        .map(({ documentRequest, ...booking }, index) => ({
          booking,
          request: displayRecord(documentRequest),
          review: index < urgentPickups.length + reviewPickups.length,
        })),
    },
  };
}
