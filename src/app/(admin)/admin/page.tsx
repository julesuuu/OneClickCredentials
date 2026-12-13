import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  ClipboardList,
  CreditCard,
  Package,
} from "lucide-react";
import { AdminLookup } from "./lookup/AdminLookup";
import { upcomingToday } from "./today-pickups";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { formatDateOnly, todayKeyInManila } from "@/lib/appointment-rules";
import { AdminActivityFeed } from "./AdminActivityFeed";
import { getAdminDashboardData } from "./actions";
import { NeedsAttention, type AttentionItem } from "./NeedsAttention";
import { summarizeDocuments } from "@/lib/request-documents";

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
      key: "ready-for-pickup",
      label: "Ready for pickup",
      description: "Documents waiting to be collected",
      count: data.readyForPickup,
      href: "/admin/requests?status=Ready",
      icon: Package,
      tone: "success",
    },
    {
      key: "pending-payments",
      label: "Payments to review",
      description: "Payments waiting for confirmation",
      count: data.pendingPayments,
      href: "/admin/requests?view=review",
      icon: CreditCard,
      tone: "warning",
    },
  ];

  const attentionItems = allAttentionItems.filter((item) => item.count > 0);

  const officeStats = [
    { value: `${data.activeRequests}`, label: "Active requests", note: null },
    {
      value: `₱${data.pendingPaymentTotal.toLocaleString()}`,
      label: "Awaiting payment review",
      note: null,
    },
    {
      value: `${data.totalStudents}`,
      label: "Students",
      note: `${data.newStudentsThisMonth} new this month`,
    },
    {
      value: `${data.activeDocumentTypes}`,
      label: "Document types available",
      note: null,
    },
  ];

  const statusEntries = Object.entries(data.statusBreakdown);

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Dashboard</h1>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase lg:pt-1.5">
          {formatDateOnly(todayKeyInManila(), {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
          })}
        </p>
        <div className="w-full lg:max-w-md">
          <AdminLookup />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-border/55 py-4 lg:grid-cols-4">
        {officeStats.map((stat) => (
          <div key={stat.label}>
            <p className="text-3xl font-semibold tracking-tight tabular-nums">
              {stat.value}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {stat.label}
              {stat.note ? ` · ${stat.note}` : null}
            </p>
          </div>
        ))}
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
        <NeedsAttention items={attentionItems} />
        <Card className="gap-0 pt-3 ring-foreground/[0.06]">
          <CardHeader>
            <h2 className="text-lg font-semibold">Today’s pickups</h2>
          </CardHeader>
          <CardContent className="space-y-4 pt-2">
            {upcoming.length ? (
              <ol className="divide-y">
                {upcoming.slice(0, 5).map((b) => (
                  <li key={b.id}>
                    <Link
                      href={`${scheduleHref}&booking=${b.id}`}
                      className="-mx-2 flex items-center gap-4 rounded-lg px-2 py-3 transition-colors hover:bg-muted/40 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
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
              className="inline-flex items-center gap-1.5 text-sm font-medium underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              href={scheduleHref}
            >
              View today’s schedule ({data.todaysAppointments})
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </div>
      <details className="border-t border-border/55 pt-4">
        <summary className="cursor-pointer rounded-sm text-sm font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          Status breakdown and recent activity
        </summary>
        <p className="mt-4 mb-3 text-sm font-medium">Requests by status</p>
        {statusEntries.length ? (
          <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {statusEntries.map(([status, count]) => (
              <div key={status} className="rounded-lg border px-3 py-2.5">
                <p className="text-xl font-semibold tabular-nums">{count}</p>
                <p className="text-xs text-muted-foreground">{status}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mb-3 text-sm text-muted-foreground">
            No requests yet.
          </p>
        )}
        <p className="mb-4 text-sm text-muted-foreground">
          {data.inactiveDocumentTypes} inactive document types
        </p>
        <AdminActivityFeed items={data.recentActivity} />
      </details>
    </div>
  );
}
