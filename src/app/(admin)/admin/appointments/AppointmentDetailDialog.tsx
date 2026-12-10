"use client";

import Link from "next/link";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  earliestBookableDate,
  formatDateOnly,
  startOfUtcDay,
} from "@/lib/appointment-rules";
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

function getTimeSlotLabel(timeSlot: string): string {
  return timeSlot === "AM"
    ? "AM Session (8:00 - 12:00)"
    : "PM Session (1:00 - 5:00)";
}

function formatYearLevel(yearLevel: string): string {
  const words = yearLevel.replace(/_/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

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
      return updateAppointmentStatus(appointment.id, status, { reason });
    },
    onSuccess: (_, variables) => {
      const labelMap: Record<TransitionStatus, string> = {
        Completed: "marked as completed",
        "No-show": "marked as no-show",
        Cancelled: "cancelled",
      };
      toast.success(`Appointment ${labelMap[variables.status]}`);
      queryClient.invalidateQueries({ queryKey: ["admin-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["admin-record"] });
      queryClient.invalidateQueries({ queryKey: ["admin-requests"] });
      onOpenChange(false);
      setCancelDialogOpen(false);
      setCancelReason("");
      router.refresh();
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  if (!appointment) return null;

  const today = earliestBookableDate();
  const date = startOfUtcDay(new Date(appointment.date));
  const isScheduled = appointment.status === "Scheduled";
  const canComplete = isScheduled && date <= today;
  const canMarkNoShow = isScheduled && date < today;
  const profile = appointment.documentRequest.user.studentProfile;
  const studentName =
    profile?.fullName ?? appointment.documentRequest.user.email;
  const studentMeta = [
    profile?.studentNumber ?? "No student number",
    profile?.course,
    profile?.yearLevel ? formatYearLevel(profile.yearLevel) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const schedulingHint =
    isScheduled && date > today
      ? "This pickup is scheduled in the future. Actions become available on the pickup date."
      : null;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[calc(100dvh-3rem)] w-[min(56rem,calc(100vw-3rem))] max-w-4xl flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
          <DialogHeader className="shrink-0 border-b px-6 py-4 pr-14">
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle className="text-lg">
                Pickup appointment · {format(date, "MMM d, yyyy")}
              </DialogTitle>
              <StatusBadge status={appointment.status} />
            </div>
            <DialogDescription>
              {getTimeSlotLabel(appointment.timeSlot)} · {studentName} ·{" "}
              {profile?.studentNumber ?? "No student number"}
            </DialogDescription>
          </DialogHeader>

          <div className="grid min-h-0 flex-1 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <div className="min-h-0 space-y-6 overflow-y-auto px-6 py-5">
              <section>
                <h3 className="text-sm font-medium text-muted-foreground">
                  Student
                </h3>
                <p className="mt-1 text-base font-medium">{studentName}</p>
                <p className="text-sm text-muted-foreground">{studentMeta}</p>
                {profile && (
                  <p className="text-sm text-muted-foreground">
                    {appointment.documentRequest.user.email}
                  </p>
                )}
              </section>

              <section>
                <h3 className="text-sm font-medium text-muted-foreground">
                  Documents to release
                </h3>
                <ul className="mt-2 space-y-1 text-sm">
                  {appointment.documentRequest.items.map((item, index) => (
                    <li key={`${item.documentType.name}-${index}`}>
                      {item.documentType.name}
                    </li>
                  ))}
                </ul>
              </section>

              {appointment.notes && (
                <section>
                  <h3 className="text-sm font-medium text-muted-foreground">
                    Notes
                  </h3>
                  <p className="mt-1 text-sm whitespace-pre-wrap">
                    {appointment.notes}
                  </p>
                </section>
              )}
            </div>

            <div className="min-h-0 space-y-6 overflow-y-auto border-t bg-muted/20 px-6 py-5 md:border-l md:border-t-0">
              <section>
                <h3 className="font-semibold">Appointment</h3>
                <dl className="mt-2 space-y-3 text-sm">
                  <div>
                    <dt className="text-muted-foreground">Date</dt>
                    <dd>
                      {formatDateOnly(date, {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Session</dt>
                    <dd>{getTimeSlotLabel(appointment.timeSlot)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Created</dt>
                    <dd>
                      {format(
                        new Date(appointment.createdAt),
                        "MMM d, yyyy 'at' h:mm a",
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Last updated</dt>
                    <dd>
                      {format(
                        new Date(appointment.updatedAt),
                        "MMM d, yyyy 'at' h:mm a",
                      )}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="border-t pt-5">
                <h3 className="font-semibold">Request</h3>
                <p className="mt-1 font-mono text-sm">
                  {appointment.documentRequest.referenceNumber}
                </p>
                <Link
                  href={`/admin/requests?${new URLSearchParams({ request: appointment.documentRequest.id, schedule: scheduleContext })}`}
                  className="mt-2 inline-block text-sm text-primary-text underline"
                >
                  Open request
                </Link>
              </section>
            </div>
          </div>

          <DialogFooter className="mx-0 mb-0 shrink-0 rounded-none px-6 py-3 sm:justify-end">
            {isScheduled ? (
              <div className="flex w-full flex-col gap-3">
                {schedulingHint && (
                  <p className="text-sm text-muted-foreground">
                    {schedulingHint}
                  </p>
                )}
                <div className="flex flex-wrap justify-end gap-2">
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
          setCancelDialogOpen(open);
          if (!open) setCancelReason("");
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel appointment?</AlertDialogTitle>
            <AlertDialogDescription>
              The student is notified by email. This will cancel the pickup for{" "}
              {profile?.fullName ?? "this student"} on{" "}
              {format(date, "EEEE, MMMM d, yyyy")}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label htmlFor="cancel-reason">Reason (optional)</Label>
            <Textarea
              id="cancel-reason"
              placeholder="e.g. Office closure, scheduling conflict..."
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={3}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={mutation.isPending}>
              Keep appointment
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                mutation.mutate({
                  status: "Cancelled",
                  reason: cancelReason.trim() || undefined,
                })
              }
              disabled={mutation.isPending}
            >
              Yes, cancel
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
