"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateOnly, startOfUtcDay } from "@/lib/appointment-rules";
import type { ReactNode } from "react";
import { StatusBadge } from "../status-badge";
import type { LookupAppointmentItem } from "./types";

export function LookupAppointmentsTab({
  appointments,
  isLoading,
  isError,
  onRetry,
  selectedAppointmentId,
  onSelectAppointment,
  pagination,
  children,
}: {
  appointments: LookupAppointmentItem[] | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  selectedAppointmentId: string | null;
  onSelectAppointment: (id: string) => void;
  pagination?: ReactNode;
  children?: ReactNode;
}) {
  if (isError) {
    return (
      <div className="space-y-3">
        <p className="font-medium">Could not load these appointments.</p>
        <Button variant="outline" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  }
  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }
  if (!appointments || appointments.length === 0) {
    return children ?? <p className="text-sm text-muted-foreground">No appointments yet.</p>;
  }

  return (
    <div className="space-y-4">
      <ul className="max-h-60 divide-y overflow-y-auto">
        {appointments.map((appointment) => (
          <li key={appointment.id}>
            <button
              type="button"
              aria-pressed={appointment.id === selectedAppointmentId}
              onClick={() => onSelectAppointment(appointment.id)}
              className={`flex min-h-11 w-full flex-wrap items-center gap-2 px-2 py-2 text-left text-sm transition-colors hover:bg-muted/60 focus-visible:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none ${
                appointment.id === selectedAppointmentId ? "bg-muted" : ""
              }`}
            >
              <span>
                {formatDateOnly(startOfUtcDay(new Date(appointment.date)))}
              </span>
              <span className="font-mono text-xs">{appointment.timeSlot}</span>
              <span className="font-mono text-xs text-muted-foreground">
                {appointment.documentRequest.referenceNumber}
              </span>
              <StatusBadge status={appointment.status} />
            </button>
          </li>
        ))}
      </ul>
      {pagination}
      {children}
    </div>
  );
}
