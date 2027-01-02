import { Suspense } from "react";
import { DashboardCardsSkeleton } from "./dashboard-cards-skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminActivitySection } from "./AdminActivityFeed";
import { AdminLookup } from "./lookup/AdminLookup";
import { getAdminDashboardData } from "./dashboard-data";
import { NeedsAttention } from "./NeedsAttention";
import { TodayPickups } from "./today-pickups-card";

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

export default function AdminDashboardPage() {
  return (
    <div className="space-y-4">
      <h1 data-admin-page-heading="" className="text-2xl font-semibold tracking-tight">
        Dashboard
      </h1>
      <Suspense fallback={
        <>
          <Skeleton aria-hidden="true" className="h-11 w-full" />
          <DashboardCardsSkeleton />
        </>
      }>
        <DashboardContent />
      </Suspense>
    </div>
  );
}

async function DashboardContent() {
  const { viewer, ...cards } = await getAdminDashboardData();
  return (
    <>
      <AdminLookup viewer={viewer} />
      <Suspense fallback={<DashboardCardsSkeleton />}>
        <DashboardCards {...cards} />
      </Suspense>
    </>
  );
}

async function DashboardCards({
  metrics,
  work,
  now,
  recentActivity,
}: Omit<Awaited<ReturnType<typeof getAdminDashboardData>>, "viewer">) {
  const [data, daily] = await Promise.all([metrics, work]);

  const knownStages = new Set<string>(statusStageOrder);
  const statusEntries: [string, number][] = [
    ...statusStageOrder
      .filter((status) => (data.statusBreakdown[status] ?? 0) > 0)
      .map(
        (status) => [status, data.statusBreakdown[status]] as [string, number],
      ),
    ...Object.entries(data.statusBreakdown).filter(
      ([status, count]) => !knownStages.has(status) && count > 0,
    ),
  ];
  const maxStatusCount = Math.max(
    0,
    ...statusEntries.map(([, count]) => count),
  );

  return (
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <NeedsAttention work={daily.work} statusCounts={data.statusBreakdown} date={daily.date} now={now} />
        <TodayPickups pickups={daily.pickups} date={daily.date} now={now} />
        {/* DOM order matches visual order at every breakpoint (stacked on
            phones, two columns on lg) so screen-reader/keyboard sequence is
            never reordered by the grid. */}
        <div className="order-3 lg:col-start-1 lg:row-start-2">
          <AdminActivitySection activity={recentActivity} />
        </div>
        <Card className="order-4 gap-0 pt-3 lg:col-start-2 lg:row-start-2">
          <CardHeader>
            <CardTitle as="h2">Requests by status</CardTitle>
          </CardHeader>
          <CardContent className="@container/counts pt-2">
            {statusEntries.length ? (
              <ul className="space-y-2.5">
                {statusEntries.map(([status, count]) => (
                  <li key={status} className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 wrap-anywhere @min-[14rem]/counts:grid-cols-[6rem_1fr_auto]">
                    <span className="text-sm">{status}</span>
                    <span
                      className="col-span-full row-start-2 h-2 overflow-hidden rounded-full bg-muted @min-[14rem]/counts:col-auto @min-[14rem]/counts:row-auto"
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
                            statusBarFills[status] ?? "var(--muted-foreground)",
                        }}
                      />
                    </span>
                    <span className="text-right text-sm font-semibold tabular-nums">
                      {count}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No requests yet.</p>
            )}
            {data.inactiveDocumentTypes > 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">
                {data.inactiveDocumentTypes} inactive document types
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>
  );
}
