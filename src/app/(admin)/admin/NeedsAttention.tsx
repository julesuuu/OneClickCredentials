import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CLINIC_TIME_ZONE, formatDateKey, formatDateOnly } from "@/lib/appointment-rules";
import type { getDashboardWork } from "./dashboard-work-data";
import { DashboardRecordLink, QueueLink } from "./dashboard-record-link";
import { appointmentQueueHref, dashboardRequestHref, scheduleHref } from "./workspace-links";
import { pickupWindow } from "./work-queue";

const reasons = {
  "not-ready": "Pickup today · Documents not ready",
  "pickup-review": "Scheduled pickup needs review",
  "checkout-review": "Checkout needs verification",
  new: "New request",
  processing: "In progress",
} as const;

const submittedDate = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeZone: CLINIC_TIME_ZONE,
});

export function NeedsAttention({
  work,
  statusCounts,
  date,
  now,
}: {
  work: Awaited<ReturnType<typeof getDashboardWork>>["work"];
  statusCounts: Record<string, number>;
  date: string;
  now: Date;
}) {
  return (
    <Card className="min-w-0 gap-0 pt-3">
      <CardHeader>
        <CardTitle as="h2">Needs attention</CardTitle>
        <p className="text-sm text-muted-foreground tabular-nums">
          {work.total} {work.total === 1 ? "request" : "requests"} in queue
          {work.urgent > 0 && ` · ${work.urgent} with pickup issues`}
        </p>
      </CardHeader>
      <CardContent className="pt-2">
        {work.total === 0 ? (
          <div className="flex items-start gap-3 py-4">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-[var(--tone-success-text)]" aria-hidden />
            <div>
              <p className="font-semibold">You’re all caught up.</p>
              <p className="text-sm text-muted-foreground">
                No requests, pickups, or checkouts currently need staff action.
              </p>
            </div>
          </div>
        ) : (
          <ol className="divide-y">
            {work.rows.map(({ kind, request, appointment }) => {
              const href = kind === "pickup-review" && appointment
                ? scheduleHref(appointment.id, "status=Scheduled&review=1")
                : dashboardRequestHref(request.id, kind === "checkout-review");
              const action = kind === "checkout-review" ? "Verify checkout"
                : kind === "pickup-review" ? "Review pickup" : "Review request";
              const urgent = kind === "not-ready" || kind === "pickup-review";
              const elapsed = appointment && (formatDateKey(appointment.date) < date ||
                (formatDateKey(appointment.date) === date &&
                  pickupWindow(appointment.timeSlot, now) === "Slot elapsed"));
              return (
                <li key={request.id}>
                  <DashboardRecordLink href={href} action={action} request={request}>
                    <span className="flex items-start gap-1.5 font-semibold">
                      {urgent && <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[var(--tone-warning-text)]" aria-hidden />}
                      {kind === "pickup-review" && elapsed ? "Unresolved after pickup slot" : reasons[kind]}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {appointment && (
                        <>Pickup {formatDateOnly(appointment.date)} · {appointment.timeSlot || "No slot"} · </>
                      )}
                      Submitted {submittedDate.format(request.createdAt)}
                    </span>
                  </DashboardRecordLink>
                </li>
              );
            })}
          </ol>
        )}
        <nav aria-label="Full work queues" className="mt-2 flex flex-wrap gap-x-4 border-t pt-2">
          <QueueLink href="/admin/requests?status=Pending&sort=oldest">
            Pending requests ({statusCounts.Pending ?? 0})
          </QueueLink>
          <QueueLink href="/admin/requests?status=Processing&sort=oldest">
            Processing ({statusCounts.Processing ?? 0})
          </QueueLink>
          <QueueLink href={appointmentQueueHref({ review: true })}>
            Pickups to review ({work.pickupReviewCount})
          </QueueLink>
          <QueueLink href="/admin/payments?view=exceptions">
            Checkout exceptions ({work.checkoutCount})
          </QueueLink>
        </nav>
      </CardContent>
    </Card>
  );
}
