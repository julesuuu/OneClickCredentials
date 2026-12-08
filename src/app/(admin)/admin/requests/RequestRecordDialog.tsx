"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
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
import {
  getAdminRequestRecord,
  rejectRequest,
  updateRequestStatus,
} from "./actions";
import { RequestRecord } from "./RequestRecord";
import {
  RequestRecordActions,
  requestNextAction,
} from "./RequestRecordActions";

export function RequestRecordDialog({
  id,
  schedule,
  onClose,
}: {
  id: string;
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
    mutationFn: async (action: () => Promise<unknown>) => {
      await action();
    },
    onSuccess: () => toast.success("Record updated."),
    onError: (error) => toast.error(error.message),
    onSettled: async (_, error) => {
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
        new URLSearchParams(window.location.search).get("request") === id
      ) {
        onClose();
      }
    },
  });

  const description = request
    ? `${request.user.studentProfile?.fullName ?? request.user.email} · ${
        request.user.studentProfile?.studentNumber ?? "No student number"
      } · Requested ${format(new Date(request.createdAt), "MMM d, yyyy")}`
    : "Loading request details…";

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="flex max-h-[calc(100dvh-3rem)] w-[min(72rem,calc(100vw-3rem))] max-w-6xl flex-col gap-0 overflow-hidden p-0 sm:max-w-6xl">
        <DialogHeader className="shrink-0 border-b px-6 py-4 pr-14">
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle className="text-lg">
              {request
                ? `Request ${request.referenceNumber}`
                : "Request record"}
            </DialogTitle>
            {request && <StatusBadge status={request.status} />}
          </div>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {detail.isError ? (
          <div className="flex-1 space-y-3 p-6">
            <p className="font-medium">Could not load this request.</p>
            <Button variant="outline" onClick={() => detail.refetch()}>
              Retry
            </Button>
          </div>
        ) : detail.isLoading ? (
          <div className="flex-1 space-y-3 p-6">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-4 w-56" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : !request ? (
          <div className="flex-1 space-y-3 p-6">
            <p className="font-medium">Request not found.</p>
            <p className="text-sm text-muted-foreground">
              It may have been removed. Close this window and refresh the queue.
            </p>
          </div>
        ) : (
          <>
            <div className="grid min-h-0 flex-1 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
              <div className="min-h-0 overflow-y-auto px-6 py-5">
                <RequestRecord request={request} schedule={schedule} />
              </div>
              <div className="min-h-0 overflow-y-auto border-t bg-muted/20 px-6 py-5 md:border-l md:border-t-0">
                {request.payment ? (
                  <PaymentDetails
                    payment={request.payment}
                    onMarkPaid={(key) =>
                      mutation.mutate(() => adminMarkPaymentPaid(key))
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
              </div>
            </div>
            {requestNextAction(request.status) && (
              <DialogFooter className="mx-0 mb-0 shrink-0 rounded-none px-6 py-3 sm:justify-end">
                <RequestRecordActions
                  request={request}
                  isPending={mutation.isPending}
                  onReject={(key, reason) =>
                    mutation.mutate(() => rejectRequest(key, reason))
                  }
                  onStatusUpdate={(key, status) =>
                    mutation.mutate(() => updateRequestStatus(key, status))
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
