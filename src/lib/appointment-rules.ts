/**
 * Pure booking rules for the request → payment → appointment flow.
 *
 * Server actions and UI both call these, so nothing here may import Prisma or
 * read the current time implicitly. Dates are local (Asia/Manila in production);
 * `toISOString()` is avoided everywhere because it shifts the day backwards.
 */

export const APPOINTMENT_LEAD_DAYS = 7;
export const APPOINTMENT_MAX_DAYS = 90;

const TERMINAL_REQUEST_STATUSES: readonly string[] = [
  "Rejected",
  "Cancelled",
  "Completed",
];
const TERMINAL_PAYMENT_STATUSES: readonly string[] = ["Refunded", "Cancelled"];

/** An appointment may only be created when there is no live row. */
const BOOKABLE_APPOINTMENT_STATUSES: readonly (string | null)[] = [
  null,
  "Cancelled",
];

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Parses `yyyy-MM-dd` into local midnight, rejecting both malformed input and
 * calendar overflow such as `2026-02-31`.
 */
export function parseDateOnly(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error(`Invalid date: ${value}`);

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month ||
    date.getDate() !== day
  ) {
    throw new Error(`Invalid date: ${value}`);
  }

  return date;
}

export function earliestBookableDate(today: Date = new Date()): Date {
  const date = startOfLocalDay(today);
  date.setDate(date.getDate() + APPOINTMENT_LEAD_DAYS);
  return date;
}

export function latestBookableDate(today: Date = new Date()): Date {
  const date = startOfLocalDay(today);
  date.setDate(date.getDate() + APPOINTMENT_MAX_DAYS);
  return date;
}

export function isWithinBookingWindow(
  date: Date,
  today: Date = new Date(),
): boolean {
  const day = startOfLocalDay(date);
  return day >= earliestBookableDate(today) && day <= latestBookableDate(today);
}

export function isTerminalRequest(input: {
  requestStatus: string;
  paymentStatus: string | null;
}): boolean {
  return (
    TERMINAL_REQUEST_STATUSES.includes(input.requestStatus) ||
    (input.paymentStatus !== null &&
      TERMINAL_PAYMENT_STATUSES.includes(input.paymentStatus))
  );
}

/** Step 2 is done once paid, or once cash has been chosen for a pending row. */
export function isPaymentStepComplete(input: {
  paymentStatus: string | null;
  paymentChannel: string | null;
}): boolean {
  if (input.paymentStatus === "Paid") return true;
  return input.paymentStatus === "Pending" && input.paymentChannel === "CASH";
}

export function canBookAppointment(input: {
  requestStatus: string;
  paymentStatus: string | null;
  paymentChannel: string | null;
  existingAppointmentStatus: string | null;
}): boolean {
  if (
    isTerminalRequest({
      requestStatus: input.requestStatus,
      paymentStatus: input.paymentStatus,
    })
  ) {
    return false;
  }

  if (!BOOKABLE_APPOINTMENT_STATUSES.includes(input.existingAppointmentStatus)) {
    return false;
  }

  if (!["Pending", "Paid"].includes(input.paymentStatus ?? "")) {
    return false;
  }

  return input.paymentStatus === "Paid" || input.paymentChannel === "CASH";
}
