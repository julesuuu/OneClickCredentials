"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "../status-badge";
import {
  adminMarkPaymentPaid,
  adminMarkPaymentRefunded,
} from "../payments/actions";
import { PaymentDetails } from "../payments/PaymentDetails";
import { recoverCheckout } from "../payments/recovery";
import {
  getAdminRequestRecord,
  rejectRequest,
  updateRequestStatus,
} from "./actions";
import { RequestRecord } from "./RequestRecord";
import { RequestRecordActions } from "./RequestRecordActions";
import { requestNextAction, scheduledPickupVersion } from "./request-workflow";

type RecordUpdate = void | {
  success: boolean;
  error?: string;
  emailOutcome?: Awaited<ReturnType<typeof updateRequestStatus>>["emailOutcome"];
};

export function showRecordUpdate(result: RecordUpdate) {
  if (result?.success === false) {
    toast.error(result.error ?? "The record could not be updated.");
    return;
  }
  switch (result?.emailOutcome) {
    case "accepted":
      toast.success("Record updated. Email accepted for delivery.");
      break;
    case "skipped":
      toast.warning("Record updated. Email was skipped. Check the recipient and email settings.");
      break;
    case "failed":
      toast.warning("Record updated. The email provider rejected the message.");
      break;
    case "unconfirmed":
      toast.warning("Record updated. Check email delivery before resending.");
      break;
    case "unchanged":
      toast.info("Status unchanged. No email sent.");
      break;
    default:
      toast.success("Record updated.");
  }
}

export function RequestRecordDialog({
  id,
  paymentView,
  linkedHref,
  schedule,
  onClose,
}: {
  id: string;
  paymentView: boolean;
  linkedHref: string;
  schedule: string;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const router = useRouter();
  const detail = useQuery({
    queryKey: ["admin-record", id],
    queryFn: () => getAdminRequestRecord(id),
  });
  const request = detail.data;
  const mutation = useMutation({
    mutationFn: (action: () => Promise<RecordUpdate>) => action(),
    onSuccess: showRecordUpdate,
    onError: () => toast.error(
      "Couldn’t confirm the update. Refresh and check the request and payment history before retrying.",
    ),
    onSettled: async (result, error) => {
      await Promise.all(
        [
          "admin-record",
          "admin-requests",
          "admin-appointments",
          "admin-lookup",
        ].map((key) => client.invalidateQueries({ queryKey: [key] })),
      );
      router.refresh();
      if (
        !error &&
        result?.success !== false &&
        new URLSearchParams(window.location.search).get("request") === id
      ) {
        onClose();
      }
    },
  });

  const payment = request?.payment;
  const label = paymentView ? "Payment" : "Request";

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        layout="wide-form"
        className="wrap-anywhere max-w-[calc(100%-1rem)] @container sm:max-w-lg md:max-w-lg"
      >
        <DialogHeader className="border-b pb-4 pr-10">
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle className="text-lg">{label} details</DialogTitle>
          </div>
          <DialogDescription>
            {paymentView && request
              ? `${request.user.studentProfile?.fullName ?? request.user.email} · ${request.user.studentProfile?.studentNumber ?? "No student number"}`
              : (request?.referenceNumber ?? "Document request")}
          </DialogDescription>
        </DialogHeader>

        {detail.isError ? (
          <div className="space-y-3 rounded-md border border-destructive/40 bg-destructive/5 p-4">
            <p className="font-medium">Could not load this record.</p>
            <Button variant="outline" onClick={() => detail.refetch()}>
              Retry
            </Button>
          </div>
        ) : detail.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-4 w-56" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : !request ? (
          <div className="space-y-3">
            <p className="font-medium">Request not found.</p>
            <p className="text-sm text-muted-foreground">
              It may have been removed. Close this window and refresh the queue.
            </p>
          </div>
        ) : (
          <>
            {paymentView ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium tabular-nums">Request {request.referenceNumber}</span>
                  <Button variant="outline" size="sm" asChild>
                    <Link replace scroll={false} href={linkedHref}>
                      View request
                    </Link>
                  </Button>
                </div>
                {payment ? (
                  <PaymentDetails
                    payment={payment}
                    hideHeading
                    onAllowRetry={(attemptId, confirmed) =>
                      mutation.mutate(() => recoverCheckout(payment.id, attemptId, confirmed))
                    }
                    onMarkPaid={(key) =>
                      mutation.mutate(() => adminMarkPaymentPaid(key, payment.amount))
                    }
                    onRefund={(key) =>
                      mutation.mutate(() => adminMarkPaymentRefunded(key))
                    }
                    isPending={mutation.isPending}
                  />
                ) : (
                  <section className="space-y-2">
                    <h3 className="font-semibold">Payment details</h3>
                    <p className="text-sm text-muted-foreground">
                      No payment recorded for this request.
                    </p>
                  </section>
                )}
              </>
            ) : (
              <>
                <RequestRecord request={request} schedule={schedule} />
                <section className="space-y-2 border-t pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold">Payment</h3>
                    {payment && (
                      <Button variant="outline" size="sm" asChild>
                        <Link replace scroll={false} href={linkedHref}>
                          View payment
                        </Link>
                      </Button>
                    )}
                  </div>
                  {payment ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={payment.status} />
                      {payment.reviewRequired && <p>Payment under review. Do not collect again.</p>}
                      {payment.method} · ₱
                      {payment.amount.toLocaleString("en-PH")}
                    </div>
                  ) : (
                    <p className="text-muted-foreground">
                      No payment recorded for this request.
                    </p>
                  )}
                </section>
              </>
            )}
            {!paymentView && requestNextAction(request.status) && (
              <DialogFooter className="max-md:[&_button]:max-w-full max-md:[&_button]:whitespace-normal">
                <RequestRecordActions
                  key={`${request.id}:${request.revision}:${request.status}`}
                  request={request}
                  isPending={mutation.isPending}
                  onReject={(key, reason) =>
                    mutation.mutate(() => rejectRequest(key, reason, request.revision, request.status))
                  }
                  onStatusUpdate={(key, status) =>
                    mutation.mutate(() => updateRequestStatus(
                      key, status, request.revision,
                      status === "Completed" ? scheduledPickupVersion(request.appointment) : undefined,
                    ))
                  }
                />
              </DialogFooter>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
