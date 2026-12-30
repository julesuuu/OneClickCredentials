import type { Prisma } from "@/generated/prisma/client";
import { manilaToday } from "@/lib/appointment-rules";
import { PAYABLE_PAYMENT_STATUSES } from "@/lib/payment-rules";
import { upcomingTimeSlots } from "./today-pickups";

export const pickupSlots = ["AM", "PM"] as const;

export const cashDue = {
  reviewRequired: false,
  status: "Pending",
  channel: "CASH",
} satisfies Prisma.PaymentWhereInput;

export const checkoutException = {
  OR: [
    { reviewRequired: true },
    {
      status: { in: [...PAYABLE_PAYMENT_STATUSES] },
      method: "Online",
      currentAttempt: { is: { state: "UNKNOWN" } },
      documentRequest: { status: { in: ["Pending", "Processing", "Ready"] } },
    },
  ],
} satisfies Prisma.PaymentWhereInput;

export const checkoutReview = {
  payment: { is: checkoutException },
} satisfies Prisma.DocumentRequestWhereInput;

export function pickupFilters(now: Date) {
  const day = manilaToday(now);
  const upcoming = upcomingTimeSlots(now);
  const elapsed = pickupSlots.filter((slot) => !upcoming.includes(slot));
  const today = { status: "Scheduled", date: day } satisfies Prisma.AppointmentWhereInput;
  const notReadyToday = {
    ...today,
    timeSlot: { in: [...pickupSlots] },
    documentRequest: { status: { in: ["Pending", "Processing"] } },
  } satisfies Prisma.AppointmentWhereInput;
  const exceptions: Prisma.AppointmentWhereInput = {
    status: "Scheduled",
    OR: [
      { date: { lt: day } },
      { date: day, timeSlot: { in: elapsed } },
      { timeSlot: { notIn: [...pickupSlots] } },
      { documentRequest: { status: { notIn: ["Pending", "Processing", "Ready"] } } },
      {
        documentRequest: {
          status: "Ready",
          OR: [
            { payment: null },
            { payment: { is: { status: { notIn: ["Paid", "Pending"] } } } },
            {
              payment: {
                is: {
                  status: "Pending",
                  OR: [{ channel: null }, { channel: { not: "CASH" } }],
                },
              },
            },
          ],
        },
      },
    ],
  };
  return { today, notReadyToday, exceptions };
}

export function pickupReviewFilter(now: Date): Prisma.AppointmentWhereInput {
  const { notReadyToday, exceptions } = pickupFilters(now);
  return { OR: [notReadyToday, exceptions] };
}

export function workQueueGroups(now: Date) {
  const { notReadyToday, exceptions } = pickupFilters(now);
  const groups = [
    { kind: "not-ready", where: { appointment: { is: notReadyToday } }, byPickup: true },
    { kind: "pickup-review", where: { appointment: { is: exceptions } }, byPickup: true },
    { kind: "checkout-review", where: checkoutReview, byPickup: false },
    { kind: "new", where: { status: "Pending" }, byPickup: false },
    {
      kind: "processing",
      where: { status: "Processing", appointment: { is: { status: "Scheduled" } } },
      byPickup: true,
    },
    { kind: "processing", where: { status: "Processing" }, byPickup: false },
  ] as const satisfies readonly {
    kind: string;
    where: Prisma.DocumentRequestWhereInput;
    byPickup: boolean;
  }[];

  // Subtract every earlier group so both the count and preview are request-unique.
  return groups.map((group, index) => ({
    ...group,
    where: {
      AND: [group.where, ...groups.slice(0, index).map(({ where }) => ({ NOT: where }))],
    } satisfies Prisma.DocumentRequestWhereInput,
  }));
}

export type WorkQueueKind = ReturnType<typeof workQueueGroups>[number]["kind"];
