"use client";

import { StatusBadge } from "../status-badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { getAdminRequestRecord } from "../requests/actions";

type Payment = NonNullable<
  NonNullable<Awaited<ReturnType<typeof getAdminRequestRecord>>>["payment"]
>;
interface PaymentDetailsProps {
  payment: Payment;
  hideHeading?: boolean;
  onMarkPaid?: (id: string) => void;
  onAllowRetry?: (attemptId: string, confirmed: boolean) => void;
  onRefund?: (id: string) => void;
  isPending?: boolean;
}
const paymentDate = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeZone: "Asia/Manila",
});
const eventDate = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Manila",
});
const eventLabels: Record<string, string> = {
  CREATED: "Payment created",
  CHECKOUT_STARTED: "Checkout started",
  CHECKOUT_CLAIMED: "Checkout creation requested",
  CHECKOUT_UNKNOWN: "Checkout status unknown",
  CHECKOUT_REVIEW: "Payment needs staff review",
  CHECKOUT_INACTIVE: "Checkout ended",
  PAID: "Payment paid",
  FAILED: "Payment failed",
  REFUNDED: "Payment refunded",
  CANCELLED: "Payment cancelled",
  AMOUNT_MISMATCH: "Amount mismatch",
};

export function PaymentReceipts({ payment }: { payment: Payment }) {
  if (!payment.uploads.length)
    return (
      <p className="text-sm text-muted-foreground">No receipt uploaded.</p>
    );
  return (
    <ul className="space-y-2">
      {payment.uploads.map((upload) => (
        <li key={upload.id}>
          <a
            href={upload.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-primary-text break-all underline underline-offset-4"
          >
            {upload.name}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function PaymentDetails({
  payment,
  hideHeading,
  onMarkPaid,
  onAllowRetry,
  onRefund,
  isPending,
}: PaymentDetailsProps) {
  const payable = payment.status === "Pending" || payment.status === "Failed";
  const attempt = payment.currentAttempt;
  const canMarkPaid = payable && (!attempt || attempt.state === "INACTIVE");
  const reviewId = payable && attempt?.state === "UNKNOWN" && payment.currentAttemptId;
  const canRefund = payment.status === "Paid";

  return (
    <section aria-label="Payment details" className="space-y-4">
      {!hideHeading && <h3 className="font-semibold">Payment details</h3>}
      <div className="min-w-0 space-y-4">
        <div className="grid grid-cols-2 gap-4 rounded-lg bg-secondary p-4 wrap-anywhere">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">Status</p>
            <StatusBadge status={payment.status} />
            <p className="mt-2 text-sm text-muted-foreground break-words">
              {payment.method}
              {payment.paymentMethodType
                ? ` • ${payment.paymentMethodType}`
                : ""}
            </p>
          </div>
          <div className="min-w-0 text-right">
            <p className="text-sm text-muted-foreground">Amount</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">₱{payment.amount.toLocaleString()}</p>
          </div>
          <div className="col-span-2 min-w-0 border-t pt-3">
            <p className="text-sm text-muted-foreground">Reference</p>
            <p className="font-mono text-sm font-medium break-all">
              {payment.referenceNumber ?? "—"}
            </p>
          </div>
          <div className="col-span-2 min-w-0 tabular-nums">
            <p className="text-sm text-muted-foreground">Created</p>
            <p className="font-medium">
              {paymentDate.format(new Date(payment.createdAt))}
            </p>
            {payment.paidAt && (
              <p className="text-sm text-muted-foreground">
                Paid {paymentDate.format(new Date(payment.paidAt))}
              </p>
            )}
          </div>
        </div>

        {reviewId && (
          <div className="space-y-2 rounded-lg border p-4 text-sm">
            <h4 className="font-semibold">Verify checkout in Xendit</h4>
            <p className="break-all font-mono">{attempt.providerSessionId ?? reviewId}</p>
            {onAllowRetry && !attempt.providerSessionId && !payment.providerCheckoutId &&
              !payment.providerPaymentId && !payment.events.some(
                (event) => ["CHECKOUT_REVIEW", "AMOUNT_MISMATCH"].includes(event.type),
              ) && (
              <form
                key={reviewId}
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  onAllowRetry(reviewId, data.has("confirmed"));
                }}
              >
                <label className="flex items-start gap-2">
                  <input type="checkbox" name="confirmed" className="mt-1" required />
                  I confirmed with Xendit that no checkout or payment exists for this reference.
                </label>
                <Button type="submit" disabled={isPending}>Allow payment retry</Button>
              </form>
            )}
          </div>
        )}

        {payment.failureReason && (
          <div>
            <p className="text-sm text-muted-foreground">Failure Reason</p>
            <p className="text-sm text-destructive-text break-words">
              {payment.failureReason}
            </p>
          </div>
        )}

        <div>
          <p className="text-sm text-muted-foreground">Receipts</p>
          <PaymentReceipts payment={payment} />
        </div>

        <details className="group">
          <summary className="cursor-pointer rounded-md py-3 text-sm font-medium hover:text-primary-text focus-visible:outline-2 focus-visible:outline-ring">
            History ({payment.events.length})
          </summary>
          {payment.events.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              No history recorded.
            </p>
          ) : (
            <ul className="mt-3 space-y-3 border-l pl-4">
              {payment.events.map((event) => (
                <li key={event.id} className="relative min-w-0">
                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-border" />
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">
                      {eventLabels[event.type] ?? event.type}
                    </p>
                    {event.toStatus && (
                      <span className="text-xs text-muted-foreground">
                        {event.fromStatus ?? "—"} → {event.toStatus}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground break-words">
                    {event.actorName ?? event.actorType} •{" "}
                    {eventDate.format(new Date(event.createdAt))}
                  </p>
                  {event.message && (
                    <p className="mt-1 text-sm text-muted-foreground break-words">
                      {event.message}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </details>
      </div>

      {((onMarkPaid && canMarkPaid) || (onRefund && canRefund)) && (
        <div className="flex justify-end gap-2 border-t pt-4">
          {onMarkPaid && canMarkPaid && (
            <Button onClick={() => onMarkPaid(payment.id)} disabled={isPending}>
              Mark as Paid
            </Button>
          )}

          {onRefund && canRefund && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" disabled={isPending}>
                  Mark as Refunded
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    Mark this payment refunded?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    Refund the transaction in the Xendit dashboard for GCash or
                    Maya, or by bank transfer for QR Ph, then record it here.
                    This does not move money by itself.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => onRefund(payment.id)}>
                    Record refund
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      )}
    </section>
  );
}
