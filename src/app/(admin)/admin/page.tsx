import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  ClipboardList,
  CreditCard,
  Package,
} from "lucide-react";
import { upcomingToday } from "./today-pickups";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDateOnly, todayKeyInManila } from "@/lib/appointment-rules";
import { AdminActivityFeed } from "./AdminActivityFeed";
import { AdminLookup } from "./lookup/AdminLookup";
import { getAdminDashboardData } from "./actions";
import { NeedsAttention, type AttentionItem } from "./NeedsAttention";
import { summarizeDocuments } from "@/lib/request-documents";

// Status pipeline in queue order. Bar fills mirror the canonical status hues
// (DESIGN.md Functional Status); labels and counts in text carry the meaning,
// bars only reinforce. Bar widths are strictly proportional to the largest
// status count (no minimum-width floor) so proportions stay truthful.
// Unknown statuses sort after the known stages.
const statusStageOrder = [
  "Pending",
  "Processing",
  "Ready",
  "Completed",
  "Rejected",
  "Cancelled",
] as const;

const statusBarFills: Record<string, string> = {
  Pending: "var(--status-pending)",
  Processing: "var(--status-processing)",
  Ready: "var(--status-ready)",
  Completed: "var(--status-completed)",
  Rejected: "var(--status-rejected)",
  Cancelled: "var(--status-cancelled)",
};

export default async function AdminDashboardPage() {
  const data = await getAdminDashboardData();

  const now = new Date();
  const upcoming = upcomingToday(data.pickups, now);
  const scheduleHref = `/admin/appointments?status=Scheduled&date=${todayKeyInManila(now)}`;
  const allAttentionItems: AttentionItem[] = [
    {
      key: "pending-requests",
      label: "Requests to process",
      description: "New requests waiting to be processed",
      count: data.pendingRequests,
      href: "/admin/requests?status=Pending",
      icon: ClipboardList,
      tone: "warning",
    },
    {
      key: "pending-payments",
      label: "Payments to review",
      description:
        data.pendingPaymentTotal > 0
          ? `₱${data.pendingPaymentTotal.toLocaleString()} waiting for confirmation`
          : "Payments waiting for confirmation",
      count: data.pendingPayments,
      href: "/admin/requests?view=review",
      icon: CreditCard,
      tone: "warning",
    },
    {
      key: "ready-for-pickup",
      label: "Ready for pickup",
      description: "Documents waiting to be collected",
      count: data.readyForPickup,
      href: "/admin/requests?status=Ready",
      icon: Package,
      tone: "success",
    },
  ];

  const attentionItems = allAttentionItems.filter((item) => item.count > 0);

  const knownStages = new Set<string>(statusStageOrder);
  const statusEntries: [string, number][] = [
    ...statusStageOrder
      .filter((status) => (data.statusBreakdown[status] ?? 0) > 0)
      .map((status) => [status, data.statusBreakdown[status]] as [string, number]),
    ...Object.entries(data.statusBreakdown).filter(
      ([status, count]) => !knownStages.has(status) && count > 0,
    ),
  ];
  const maxStatusCount = Math.max(
    0,
    ...statusEntries.map(([, count]) => count),
  );

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Dashboard</h1>
      <div className="space-y-1">
        <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
          <time dateTime={todayKeyInManila()}>
            {formatDateOnly(todayKeyInManila(), {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </time>
        </p>
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground tabular-nums">
            {data.activeRequests}
          </span>{" "}
          active requests ·{" "}
          <span className="font-medium text-foreground tabular-nums">
            {data.totalStudents}
          </span>{" "}
          students ({data.newStudentsThisMonth} new this month) ·{" "}
          <span className="font-medium text-foreground tabular-nums">
            {data.activeDocumentTypes}
          </span>{" "}
          document types available
        </p>
      </div>
      <AdminLookup viewer={data.viewer} />
      <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="order-1 lg:col-start-1 lg:row-start-1">
          <NeedsAttention items={attentionItems} />
        </div>
        <Card className="order-2 gap-0 pt-3 lg:col-start-2 lg:row-start-1">
          <CardHeader>
            <CardTitle as="h2">Today’s pickups</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-2">
            {upcoming.length ? (
              <ol className="divide-y">
                {upcoming.slice(0, 5).map((b) => (
                  <li key={b.id}>
                    <Link
                      href={`${scheduleHref}&booking=${b.id}`}
                      className="-mx-2 flex items-center gap-4 rounded-lg px-2 py-3 transition-colors hover:bg-muted/40 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                    >
                      <span className="w-11 shrink-0 rounded-md bg-muted px-2 py-1 text-center font-mono text-xs font-semibold tabular-nums">
                        {b.timeSlot}
                      </span>
                      <span className="min-w-0 text-sm font-medium">
                        {b.documentRequest.user.studentProfile?.fullName ??
                          b.documentRequest.user.name}
                        <small className="block text-muted-foreground">
                          <span className="font-mono text-xs">
                            {b.documentRequest.referenceNumber}
                          </span>{" "}
                          ·{" "}
                          {summarizeDocuments(
                            b.documentRequest.items.map(
                              (i) => i.documentType.name,
                            ),
                          )}
                        </small>
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="flex items-center gap-3 py-1">
                <span className="shrink-0 rounded-full bg-muted p-2">
                  <CalendarClock
                    className="h-4 w-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                </span>
                <p className="text-sm text-muted-foreground">
                  {data.todaysAppointments > 0
                    ? "No upcoming pickups left today."
                    : "No pickups scheduled today."}
                </p>
              </div>
            )}
            <Link
              className="inline-flex min-h-11 items-center gap-1.5 py-2 text-sm font-medium underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring sm:min-h-8 sm:py-1"
              href={scheduleHref}
            >
              View today’s schedule ({data.todaysAppointments})
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
        {/* DOM order matches visual order at every breakpoint (stacked on
            phones, two columns on lg) so screen-reader/keyboard sequence is
            never reordered by the grid. */}
        <div className="order-3 lg:col-start-1 lg:row-start-2">
          <AdminActivityFeed items={data.recentActivity} />
        </div>
        <Card className="order-4 gap-0 pt-3 lg:col-start-2 lg:row-start-2">
          <CardHeader>
            <CardTitle as="h2">Requests by status</CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            {statusEntries.length ? (
              <ul className="space-y-2.5">
                {statusEntries.map(([status, count]) => (
                  <li key={status} className="flex items-center gap-3">
                    <span className="w-24 shrink-0 text-sm">{status}</span>
                    <span
                      className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
                      aria-hidden="true"
                    >
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: `${
                            maxStatusCount > 0
                              ? (count / maxStatusCount) * 100
                              : 0
                          }%`,
                          backgroundColor:
                            statusBarFills[status] ??
                            "var(--muted-foreground)",
                        }}
                      />
                    </span>
                    <span className="w-8 shrink-0 text-right font-mono text-sm tabular-nums">
                      {count}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No requests yet.
              </p>
            )}
            {data.inactiveDocumentTypes > 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">
                {data.inactiveDocumentTypes} inactive document types
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
