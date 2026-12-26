import { isPaymentStepComplete } from "@/lib/appointment-rules";
import { PAYABLE_PAYMENT_STATUSES } from "@/lib/payment-rules";
import type { CheckoutState } from "@/lib/request-rules";
import { upcomingTimeSlots } from "./today-pickups";
import type { WorkQueueKind } from "./work-queue-filters";

export const WORK_PREVIEW_LIMIT = 5;

export function workPreview<T>(
  groups: { kind: WorkQueueKind; count: number; rows: T[] }[],
) {
  return {
    total: groups.reduce((total, { count }) => total + count, 0),
    urgent: groups
      .filter(({ kind }) => kind === "not-ready" || kind === "pickup-review")
      .reduce((total, { count }) => total + count, 0),
    rows: groups
      .flatMap(({ kind, rows }) => rows.map((request) => ({ kind, request })))
      .slice(0, WORK_PREVIEW_LIMIT),
  };
}

interface PaymentContext {
  amount: number;
  method: string;
  status: string;
  channel: string | null;
  checkout: CheckoutState;
  hasAttempt: boolean;
}

export function paymentContext(payment: PaymentContext | null) {
  if (!payment) return "Payment record needs review";
  if (["Paid", "Refunded", "Cancelled"].includes(payment.status)) return payment.status;
  if (isPaymentStepComplete({ paymentStatus: payment.status, paymentChannel: payment.channel })) {
    return `₱${payment.amount.toLocaleString("en-PH")} due at pickup`;
  }
  if (payment.checkout === "UNKNOWN") {
    return payment.method === "Online" && payment.hasAttempt &&
      PAYABLE_PAYMENT_STATUSES.some((status) => status === payment.status)
      ? "Checkout needs verification"
      : "Payment record needs review";
  }
  if (payment.status === "Failed") return "Payment failed";
  if (payment.status === "Pending" && payment.method === "Online") {
    return "Awaiting online payment";
  }
  return "Payment record needs review";
}

export function pickupWindow(slot: string, now: Date) {
  const upcoming = upcomingTimeSlots(now);
  if (slot !== "AM" && slot !== "PM") return "Slot needs review";
  if (!upcoming.includes(slot)) return "Slot elapsed";
  return slot === upcoming[0] ? "Current window" : "Upcoming";
}
