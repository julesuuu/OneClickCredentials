"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateOnly, startOfUtcDay } from "@/lib/appointment-rules";
import type { AppointmentWithRelations } from "../appointments/actions";
import { AppointmentSummary } from "../appointments/AppointmentSummary";
import { StatusBadge } from "../status-badge";

export function LookupAppointmentsTab({
  appointments,
  isLoading,
  isError,
  onRetry,
  selectedAppointmentId,
  onSelectAppointment,
}: {
  appointments: AppointmentWithRelations[] | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  selectedAppointmentId: string | null;
  onSelectAppointment: (id: string) => void;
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
    return (
      <p className="text-sm text-muted-foreground">
        {selectedAppointmentId ? "Appointment not found." : "No appointments yet."}
      </p>
    );
  }

  const selected = appointments.find((a) => a.id === selectedAppointmentId);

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
      {selected && <AppointmentSummary appointment={selected} />}
      {selectedAppointmentId && !selected && (
        <p className="text-sm text-muted-foreground">Appointment not found.</p>
      )}
    </div>
  );
}
