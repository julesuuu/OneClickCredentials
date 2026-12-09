export const TERMINAL_REQUEST_STATUSES = [
  "Completed",
  "Rejected",
  "Cancelled",
];

export function isActiveRequestStatus(status: string): boolean {
  return !TERMINAL_REQUEST_STATUSES.includes(status);
}

const BLOCKING_PAYMENT_STATUSES = ["Paid", "Refunded"];
const BLOCKING_APPOINTMENT_STATUSES = ["Scheduled", "Completed", "No-show"];

export interface CancelRequestInput {
  requestStatus: string;
  paymentStatus: string | null | undefined;
  appointmentStatus: string | null | undefined;
}

/**
 * A student may cancel only before money is committed and before an active
 * pickup exists. A previously cancelled appointment does not block.
 */
export function canCancelRequest({
  requestStatus,
  paymentStatus,
  appointmentStatus,
}: CancelRequestInput): boolean {
  if (TERMINAL_REQUEST_STATUSES.includes(requestStatus)) return false;
  if (paymentStatus && BLOCKING_PAYMENT_STATUSES.includes(paymentStatus)) {
    return false;
  }
  if (
    appointmentStatus &&
    BLOCKING_APPOINTMENT_STATUSES.includes(appointmentStatus)
  ) {
    return false;
  }
  return true;
}
