"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { AccountActor } from "@/lib/account-permissions";
import { formatDateOnly, startOfUtcDay } from "@/lib/appointment-rules";
import { AppointmentSummary } from "../appointments/AppointmentSummary";
import { scheduleHref } from "../workspace-links";
import { getLookupAppointment } from "./actions";

export function LookupAppointmentDetail({
  userId,
  appointmentId,
  viewer,
}: {
  userId: string;
  appointmentId: string;
  viewer: AccountActor;
}) {
  const detail = useQuery({
    queryKey: ["admin-appointments", viewer.id, viewer.role, userId, appointmentId],
    queryFn: () => getLookupAppointment(userId, appointmentId),
  });

  if (detail.isError) {
    return (
      <div className="space-y-2 border-t pt-4">
        <p>Could not load this appointment.</p>
        <Button variant="outline" onClick={() => detail.refetch()}>Retry</Button>
      </div>
    );
  }
  if (detail.isLoading) {
    return <Skeleton className="h-24 w-full" />;
  }
  if (!detail.data) {
    return <p className="text-sm text-muted-foreground">Appointment not found.</p>;
  }

  const appointment = detail.data;

  return (
    <div className="space-y-4 border-t pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-sm font-medium">
          {formatDateOnly(startOfUtcDay(new Date(appointment.date)), {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
          {" · "}
          {appointment.timeSlot}
        </p>
        <Button asChild className="md:min-h-8">
          <Link href={scheduleHref(appointment.id)}>Open appointment</Link>
        </Button>
      </div>
      <AppointmentSummary appointment={appointment} />
    </div>
  );
}
