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

export type CheckoutState =
  | "NONE"
  | "STARTING"
  | "ACTIVE"
  | "UNKNOWN"
  | "INACTIVE"
  | "COMPLETED";

export function checkoutState(payment: {
  currentAttemptId: string | null;
  currentAttempt: { state: CheckoutState } | null;
  providerCheckoutId: string | null;
}): CheckoutState {
  return (
    payment.currentAttempt?.state ??
    (payment.currentAttemptId || payment.providerCheckoutId ? "UNKNOWN" : "NONE")
  );
}

export function canEditDocuments({
  requestStatus,
  paymentStatus,
  appointmentStatus,
  cashConfirmed,
  checkout,
}: CancelRequestInput & { cashConfirmed: boolean; checkout: CheckoutState }): boolean {
  return (
    requestStatus === "Pending" &&
    (paymentStatus === "Pending" || paymentStatus === "Failed") &&
    (appointmentStatus == null || appointmentStatus === "Cancelled") &&
    cashConfirmed === false &&
    (checkout === "NONE" || checkout === "INACTIVE")
  );
}

/**
 * Cancellation additionally requires a settled checkout: an unresolved
 * (STARTING/ACTIVE/UNKNOWN/COMPLETED) attempt locks it, mirroring the
 * server-side cancel transaction guard. Shared by the request flow and
 * the tracker so both offer Cancel under identical conditions.
 */
export function canCancelRequestWithCheckout(
  input: CancelRequestInput & { checkout: CheckoutState },
): boolean {
  return (
    (input.checkout === "NONE" || input.checkout === "INACTIVE") &&
    canCancelRequest(input)
  );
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
