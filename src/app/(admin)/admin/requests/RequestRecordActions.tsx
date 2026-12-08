"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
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
import type { getAdminRequestRecord } from "./actions";

type Request = NonNullable<Awaited<ReturnType<typeof getAdminRequestRecord>>>;

const nextActions: Record<
  string,
  { label: string; nextStatus: string } | null
> = {
  Pending: { label: "Process request", nextStatus: "Processing" },
  Processing: { label: "Mark ready for pickup", nextStatus: "Ready" },
  Ready: { label: "Mark completed", nextStatus: "Completed" },
  Completed: null,
  Rejected: null,
  Cancelled: null,
};

export function requestNextAction(status: string) {
  return nextActions[status] ?? null;
}

interface RequestRecordActionsProps {
  request: Request;
  onStatusUpdate: (id: string, status: string) => void;
  onReject: (id: string, reason: string) => void;
  isPending: boolean;
}

export function RequestRecordActions({
  request,
  onStatusUpdate,
  onReject,
  isPending,
}: RequestRecordActionsProps) {
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const action = nextActions[request.status];
  const rejectionBlocked =
    request.payment?.status === "Paid" ||
    request.payment?.status === "Refunded";
  const completionBlocked =
    action?.nextStatus === "Completed" && request.payment?.status !== "Paid";

  if (!action) return null;

  return (
    <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center">
      {completionBlocked ? (
        <p className="text-sm text-muted-foreground sm:mr-auto">
          Mark the payment as paid before completing this request.
        </p>
      ) : rejectionBlocked ? (
        <p className="text-sm text-muted-foreground sm:mr-auto">
          Refund the payment before rejecting this request.
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2 sm:ml-auto">
        <AlertDialog open={rejecting} onOpenChange={setRejecting}>
          <AlertDialogTrigger asChild>
            <Button variant="outline" disabled={isPending || rejectionBlocked}>
              Reject
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="sm:max-w-md">
            <AlertDialogHeader>
              <AlertDialogTitle>Reject this request?</AlertDialogTitle>
              <AlertDialogDescription>
                The student is notified by email. The reason is shown on their
                request.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <Textarea
              aria-label="Rejection reason"
              placeholder="Why is this request being rejected?"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="min-h-24"
            />
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-white hover:bg-destructive/90"
                disabled={!reason.trim() || isPending}
                onClick={(event) => {
                  event.preventDefault();
                  if (!reason.trim()) return;
                  onReject(request.id, reason.trim());
                  setRejecting(false);
                }}
              >
                Confirm rejection
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <Button
          onClick={() => onStatusUpdate(request.id, action.nextStatus)}
          disabled={isPending || completionBlocked}
        >
          {action.label}
        </Button>
      </div>
    </div>
  );
}
