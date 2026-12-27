"use client";

import Link from "next/link";
import { format } from "date-fns";
import { formatDateOnly, startOfUtcDay } from "@/lib/appointment-rules";
import type { AppointmentWithRelations } from "./actions";

export function getTimeSlotLabel(timeSlot: string): string {
  return timeSlot === "AM"
    ? "AM Session (8:00 - 12:00)"
    : "PM Session (1:00 - 5:00)";
}

function formatYearLevel(yearLevel: string): string {
  const words = yearLevel.replace(/_/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function AppointmentSummary({
  appointment,
  scheduleContext = "",
}: {
  appointment: AppointmentWithRelations;
  scheduleContext?: string;
}) {
  const date = startOfUtcDay(new Date(appointment.date));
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

  return (
    <div className="grid grid-cols-1 gap-5 wrap-anywhere md:grid-cols-2">
      <div className="space-y-5">
        <section>
          <h3 className="text-sm font-medium text-muted-foreground">Student</h3>
          <p className="mt-1 text-base font-semibold">{studentName}</p>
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
            <h3 className="text-sm font-medium text-muted-foreground">Notes</h3>
            <p className="mt-1 text-sm whitespace-pre-wrap">{appointment.notes}</p>
          </section>
        )}
      </div>

      <div className="space-y-6 border-t pt-4 md:border-l md:border-t-0 md:pt-0 md:pl-6">
        <section>
          <h3 className="font-semibold">Appointment</h3>
          <dl className="mt-2 space-y-3 text-sm tabular-nums [&_dd]:font-medium">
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
                {format(new Date(appointment.createdAt), "MMM d, yyyy 'at' h:mm a")}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Last updated</dt>
              <dd>
                {format(new Date(appointment.updatedAt), "MMM d, yyyy 'at' h:mm a")}
              </dd>
            </div>
          </dl>
        </section>

        <section className="border-t pt-5">
          <h3 className="font-semibold">Request</h3>
          <p className="mt-1 font-mono text-sm">
            {appointment.documentRequest.referenceNumber}
          </p>
          <p className="mt-1 text-sm">
            {appointment.documentRequest.status} · Payment:{" "}
            {appointment.documentRequest.payment?.status ?? "Not recorded"}
          </p>
          <Link
            href={`/admin/requests?${new URLSearchParams({ request: appointment.documentRequest.id, schedule: scheduleContext })}`}
            className="inline-flex items-center text-sm text-primary-text underline max-md:min-h-11 md:mt-2"
          >
            Open request
          </Link>
        </section>
      </div>
    </div>
  );
}
