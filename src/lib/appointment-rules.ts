/**
 * Pure booking rules for the request → payment → appointment flow.
 *
 * Pickup dates are calendar dates (stored as PostgreSQL `DATE` / UTC midnight
 * in Prisma). All date-key parsing and formatting operates in UTC so server and
 * browser timezones never shift a date by a day; "today" is computed explicitly
 * in `Asia/Manila`.
 */

export const CLINIC_TIME_ZONE = "Asia/Manila";
export const APPOINTMENT_MAX_DAYS = 30;

/** A session remains selectable until its end in Philippine time. */
export function availablePickupSlots(key: string, now = new Date()): string[] {
  const today = todayKeyInManila(now);
  if (key < today) return [];
  if (key > today) return ["AM", "PM"];
  const hour = Number(new Intl.DateTimeFormat("en-US", {
    timeZone: CLINIC_TIME_ZONE, hourCycle: "h23", hour: "numeric",
  }).format(now));
  if (hour >= 17) return [];
  return hour >= 12 ? ["PM"] : ["AM", "PM"];
}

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
  "No-show",
];

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/** Returns the current calendar date in Manila as `yyyy-MM-dd`. */
export function todayKeyInManila(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CLINIC_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("Could not resolve Manila calendar date");
  }

  return `${year}-${month}-${day}`;
}

export function startOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

/**
 * Parses `yyyy-MM-dd` into UTC midnight, rejecting both malformed input and
 * calendar overflow such as `2026-02-31`.
 */
export function parseDateOnly(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error(`Invalid date: ${value}`);

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`Invalid date: ${value}`);
  }

  return date;
}

/** Formats a UTC-midnight calendar date (or ISO string) as `yyyy-MM-dd`. */
export function formatDateKey(value: Date | string): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    parseDateOnly(value);
    return value;
  }

  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date: ${String(value)}`);
  }

  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

/** Formats a UTC-midnight calendar date without shifting across timezones. */
export function formatDateOnly(
  value: Date | string,
  options: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    year: "numeric",
  },
): string {
  const date =
    typeof value === "string"
      ? /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? parseDateOnly(value)
        : new Date(value)
      : value;

  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date: ${String(value)}`);
  }

  return new Intl.DateTimeFormat("en-US", {
    ...options,
    timeZone: "UTC",
  }).format(date);
}

/**
 * Converts a UTC-midnight calendar date (or `yyyy-MM-dd`) into a local
 * calendar `Date` for UI widgets like `react-day-picker` that inspect local
 * `getFullYear()` / `getMonth()` / `getDate()`.
 */
export function toLocalCalendarDate(value: Date | string): Date {
  const [year, month, day] = formatDateKey(value).split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function manilaToday(now: Date = new Date()): Date {
  return parseDateOnly(todayKeyInManila(now));
}

/** Same-day pickups are allowed; the earliest bookable date is Manila today. */
export function earliestBookableDate(today: Date = manilaToday()): Date {
  return startOfUtcDay(today);
}

export function latestBookableDate(today: Date = manilaToday()): Date {
  const date = startOfUtcDay(today);
  date.setUTCDate(date.getUTCDate() + APPOINTMENT_MAX_DAYS);
  return date;
}

export function isWithinBookingWindow(
  date: Date,
  today: Date = manilaToday(),
): boolean {
  const day = startOfUtcDay(date);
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

  if (
    !BOOKABLE_APPOINTMENT_STATUSES.includes(input.existingAppointmentStatus)
  ) {
    return false;
  }

  if (!["Pending", "Paid"].includes(input.paymentStatus ?? "")) {
    return false;
  }

  return input.paymentStatus === "Paid" || input.paymentChannel === "CASH";
}
