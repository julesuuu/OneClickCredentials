import { AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateOnly } from "@/lib/appointment-rules";
import type { getDashboardWork } from "./dashboard-work-data";
import { DashboardRecordLink, QueueLink } from "./dashboard-record-link";
import { pickupWindow } from "./work-queue";
import { appointmentQueueHref, scheduleHref } from "./workspace-links";

export function TodayPickups({
  pickups,
  date,
  now,
}: {
  pickups: Awaited<ReturnType<typeof getDashboardWork>>["pickups"];
  date: string;
  now: Date;
}) {
  const groups = [
    ...pickups.slots,
    ...(pickups.otherSlots > 0
      ? [{
          slot: "Other", scheduled: pickups.otherSlots, review: pickups.otherSlots,
          ready: 0, notReady: 0, cash: 0,
        }] : []),
  ];
  return (
    <Card className="min-w-0 gap-0 pt-3">
      <CardHeader>
        <CardTitle as="h2">Today’s pickups</CardTitle>
        <p className="text-sm text-muted-foreground tabular-nums">
          {formatDateOnly(date)} · {pickups.total} scheduled
        </p>
      </CardHeader>
      <CardContent className="space-y-3 pt-3">
        {pickups.total === 0 ? (
          <p className="text-sm text-muted-foreground">No pickups scheduled today.</p>
        ) : !pickups.upcoming && (
          <p className="text-sm font-medium">
            No upcoming pickups left today. Unresolved pickups remain.
          </p>
        )}
        {groups.map(({ slot, scheduled, ready, notReady, cash, review }) => {
          const rows = pickups.rows.filter(({ booking }) =>
            slot === "Other" ? booking.timeSlot !== "AM" && booking.timeSlot !== "PM"
              : booking.timeSlot === slot,
          );
          const window = pickupWindow(slot, now);
          return (
            <section key={slot} aria-label={`${slot} pickups`} className="rounded-lg border px-3 py-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <h3 className="text-sm font-semibold">{slot === "Other" ? "Other slots" : slot}</h3>
                <span className="text-xs font-medium text-muted-foreground">{window}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                {scheduled} scheduled
                {slot !== "Other" && ` · ${ready} ready · ${notReady} not ready · ${cash} cash due`}
              </p>
              {review > 0 && (
                <QueueLink href={appointmentQueueHref({ date, review: true, slot })}>
                  {review} {window === "Slot elapsed" ? "unresolved after slot" : "to review"}
                </QueueLink>
              )}
              {rows.length > 0 && (
                <ul className="mt-1 divide-y border-t">
                  {rows.map(({ booking, request, review }) => (
                    <li key={booking.id}>
                      <DashboardRecordLink
                        href={scheduleHref(booking.id, new URLSearchParams({
                          status: "Scheduled", date,
                        }).toString())}
                        action="View pickup"
                        request={request}
                      >
                        {review && (
                          <span className="flex items-center gap-1.5 font-semibold">
                            <AlertTriangle className="size-4 shrink-0 text-[var(--tone-warning-text)]" aria-hidden />
                            {["Pending", "Processing"].includes(request.status)
                              ? "Documents not ready" : "Pickup needs review"}
                            {slot === "Other" && ` · ${booking.timeSlot || "No slot"}`}
                          </span>
                        )}
                      </DashboardRecordLink>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
        <QueueLink href={appointmentQueueHref({ date })}>
          View today’s schedule ({pickups.total})
        </QueueLink>
      </CardContent>
    </Card>
  );
}
