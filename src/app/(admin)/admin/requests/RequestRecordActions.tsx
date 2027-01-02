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
import { canCompleteRequest, canRejectRequest } from "@/lib/payment-rules";
import { checkoutState } from "@/lib/request-rules";
import { requestNextAction } from "./request-workflow";

type Request = NonNullable<Awaited<ReturnType<typeof getAdminRequestRecord>>>;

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
  const action = requestNextAction(request.status);
  const verify = request.payment?.reviewRequired || (request.payment &&
    canRejectRequest(request.payment.status) &&
    !["INACTIVE", "NONE"].includes(checkoutState(request.payment)));
  const rejectionBlocked = !canRejectRequest(request.payment?.status) || !!verify;
  const completionBlocked =
    action?.nextStatus === "Completed" && (!!verify || !canCompleteRequest(request.payment?.status));

  if (!action) return null;

  return (
    <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center">
      {verify ? (
        <p className="text-sm text-muted-foreground sm:mr-auto">
          Verify checkout before rejecting or releasing this request.
        </p>
      ) : completionBlocked ? (
        <p className="text-sm text-muted-foreground sm:mr-auto">
          Mark the payment as paid before completing this request.
        </p>
      ) : action.nextStatus === "Completed" ? (
        <p className="text-sm text-muted-foreground sm:mr-auto">
          Check the student’s ID before releasing the documents.
          {request.appointment?.status === "Scheduled" &&
            " Marking completed also closes the pickup."}
        </p>
      ) : rejectionBlocked ? (
        <p className="text-sm text-muted-foreground sm:mr-auto">
          Paid or refunded requests cannot be rejected.
        </p>
      ) : null}
      <div className="grid grid-cols-1 gap-2 sm:ml-auto sm:flex sm:flex-wrap sm:justify-end md:shrink-0">
        <AlertDialog open={rejecting} onOpenChange={setRejecting}>
          <AlertDialogTrigger asChild>
            <Button variant="outline" disabled={isPending || rejectionBlocked}>
              Reject
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="grid-cols-1 wrap-anywhere sm:max-w-md">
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
            <AlertDialogFooter className="mx-0 flex-wrap px-0 *:h-auto *:max-w-full *:whitespace-normal">
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-white hover:bg-destructive/90"
                disabled={!reason.trim() || isPending || rejectionBlocked}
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
