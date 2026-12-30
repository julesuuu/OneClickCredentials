"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { earliestBookableDate, formatDateOnly, startOfUtcDay } from "@/lib/appointment-rules";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { StatusBadge } from "../status-badge";
import { canCompleteRequest } from "@/lib/payment-rules";
import {
  AppointmentSummary,
  getTimeSlotLabel,
} from "./AppointmentSummary";
import {
  updateAppointmentStatus,
  type AppointmentWithRelations,
} from "./actions";

interface AppointmentDetailDialogProps {
  appointment: AppointmentWithRelations | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type TransitionStatus = "Completed" | "No-show" | "Cancelled";

export function AppointmentDetailDialog({
  appointment,
  open,
  onOpenChange,
}: AppointmentDetailDialogProps) {
  const router = useRouter();
  const scheduleContext = useSearchParams().toString();
  const queryClient = useQueryClient();
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  const mutation = useMutation({
    mutationFn: ({
      status,
      reason,
    }: {
      status: TransitionStatus;
      reason?: string;
    }) => {
      if (!appointment) throw new Error("No appointment selected");
      return updateAppointmentStatus(appointment.id, status, {
        expectedUpdatedAt: new Date(appointment.updatedAt).toISOString(),
        reason,
      });
    },
    onSuccess: (result, variables) => {
      const labelMap: Record<TransitionStatus, string> = {
        Completed: "marked as completed",
        "No-show": "marked as no-show",
        Cancelled: "cancelled",
      };
      if ("emailOutcome" in result && result.emailOutcome === "unchanged") {
        toast.info("Already completed. No email sent.");
      } else if ("emailOutcome" in result && result.emailOutcome !== "accepted") {
        toast.warning("Release saved. Check email delivery before resending.");
      } else if (result.success) {
        toast.success(`Appointment ${labelMap[variables.status]}`);
      } else {
        toast.error("This appointment changed. Reopen it to review the latest details.");
      }
      queryClient.invalidateQueries({ queryKey: ["admin-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["admin-record"] });
      queryClient.invalidateQueries({ queryKey: ["admin-requests"] });
      queryClient.invalidateQueries({ queryKey: ["admin-lookup"] });
      onOpenChange(false);
      setCancelDialogOpen(false);
      setCancelReason("");
      router.refresh();
    },
    onError: () => {
      toast.error("Refresh and check the latest pickup and payment before trying again.");
    },
  });

  if (!appointment) return null;

  const today = earliestBookableDate();
  const date = startOfUtcDay(new Date(appointment.date));
  const isScheduled = appointment.status === "Scheduled";
  const request = appointment.documentRequest;
  const ready = request.status === "Ready" || request.status === "Completed";
  const canComplete = isScheduled && ready && !request.payment?.reviewRequired &&
    canCompleteRequest(request.payment?.status);
  const canMarkNoShow = isScheduled && date < today;
  const profile = appointment.documentRequest.user.studentProfile;
  const studentName =
    profile?.fullName ?? appointment.documentRequest.user.email;
  const schedulingHint = request.payment?.reviewRequired
    ? "Verify the payment with finance before release."
    : !ready
    ? "The request must be ready for pickup before release."
    : !canComplete
      ? "Record payment before releasing the documents."
      : request.status === "Completed"
        ? "The request is complete. Close the remaining pickup after checking the record."
        : "Check the student’s ID before release. Marking completed also closes the request.";

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent layout="wide-form" className="wrap-anywhere">
          <DialogHeader className="border-b pb-4 pr-10">
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle className="text-lg">
                Pickup appointment · {formatDateOnly(date)}
              </DialogTitle>
              <StatusBadge status={appointment.status} />
            </div>
            <DialogDescription>
              {getTimeSlotLabel(appointment.timeSlot)} · {studentName} ·{" "}
              {profile?.studentNumber ?? "No student number"}
            </DialogDescription>
          </DialogHeader>

          <AppointmentSummary
            appointment={appointment}
            scheduleContext={scheduleContext}
          />

          <DialogFooter className="max-md:[&_button]:max-w-full max-md:[&_button]:whitespace-normal">
            {isScheduled ? (
              <div className="flex w-full flex-col gap-3">
                {schedulingHint && (
                  <p className="rounded-md bg-secondary px-3 py-2 text-sm text-muted-foreground">
                    {schedulingHint}
                  </p>
                )}
                <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:justify-end">
                  <Button
                    variant="outline"
                    onClick={() => mutation.mutate({ status: "No-show" })}
                    disabled={!canMarkNoShow || mutation.isPending}
                  >
                    Mark no-show
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => setCancelDialogOpen(true)}
                    disabled={mutation.isPending}
                  >
                    Cancel appointment
                  </Button>
                  <Button
                    onClick={() => mutation.mutate({ status: "Completed" })}
                    disabled={!canComplete || mutation.isPending}
                  >
                    Mark completed
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm text-muted-foreground">
                  Last updated:{" "}
                  {format(
                    new Date(appointment.updatedAt),
                    "MMM d, yyyy 'at' h:mm a",
                  )}
                </span>
                <span className="text-sm font-medium text-muted-foreground">
                  Closed
                </span>
              </div>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={cancelDialogOpen}
        onOpenChange={(open) => {
          if (mutation.isPending) return;
          setCancelDialogOpen(open);
          if (!open) setCancelReason("");
        }}
      >
        <AlertDialogContent className="wrap-anywhere">
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel appointment?</AlertDialogTitle>
            <AlertDialogDescription>
              The student is notified by email. This will cancel the pickup for{" "}
              {profile?.fullName ?? "this student"} on{" "}
              {formatDateOnly(date, { dateStyle: "full" })} ({appointment.timeSlot}).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label htmlFor="cancel-reason">Reason shared with the student (optional)</Label>
            <Textarea
              id="cancel-reason"
              maxLength={500}
              placeholder="e.g. Office closure, scheduling conflict..."
              value={cancelReason}
              disabled={mutation.isPending}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={3}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={mutation.isPending}>
              Keep appointment
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                mutation.mutate({
                  status: "Cancelled",
                  reason: cancelReason.trim() || undefined,
                });
              }}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? "Cancelling…" : "Yes, cancel"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
