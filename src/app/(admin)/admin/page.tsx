import Link from "next/link";
import { ClipboardList, CreditCard, Package } from "lucide-react";
import { AdminLookup } from "./lookup/AdminLookup";
import { upcomingToday } from "./today-pickups";
import { Card, CardContent } from "@/components/ui/card";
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

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Today</h1>
        <p className="text-muted-foreground mt-1">
          {formatDateOnly(todayKeyInManila(), {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
          })}
        </p>
      </div>

      <AdminLookup />
      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <NeedsAttention items={attentionItems} />
        <Card>
          <CardContent className="space-y-4 p-6">
            <h2 className="text-lg font-semibold">Today’s pickups</h2>
            {upcoming.length ? (
              <ol className="divide-y">
                {upcoming.slice(0, 5).map((b) => (
                  <li key={b.id}>
                    <Link
                      href={`${scheduleHref}&booking=${b.id}`}
                      className="flex items-baseline gap-4 py-3 hover:underline"
                    >
                      <span className="text-sm font-semibold">
                        {b.timeSlot}
                      </span>
                      <span>
                        {b.documentRequest.user.studentProfile?.fullName ??
                          b.documentRequest.user.name}
                        <small className="block text-muted-foreground">
                          {b.documentRequest.referenceNumber} ·{" "}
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
              <p className="text-sm text-muted-foreground">
                No upcoming pickups today.
              </p>
            )}
            <Link className="text-sm underline" href={scheduleHref}>
              View today’s schedule ({data.todaysAppointments})
            </Link>
          </CardContent>
        </Card>
      </div>
      <details className="border-t pt-4">
        <summary className="cursor-pointer font-medium">
          Office summary and recent activity
        </summary>
        <p className="my-4 text-sm text-muted-foreground">
          {data.totalStudents} students ({data.newStudentsThisMonth} new this
          month) · {data.activeRequests} active requests ·{" "}
          {data.activeDocumentTypes} active document types (
          {data.inactiveDocumentTypes} inactive) · ₱
          {data.pendingPaymentTotal.toLocaleString()} awaiting review
        </p>
        <p className="mb-4 text-sm">
          Requests by status:{" "}
          {Object.entries(data.statusBreakdown)
            .map(([status, count]) => `${status}: ${count}`)
            .join(" · ") || "No requests yet."}
        </p>
        <AdminActivityFeed items={data.recentActivity} />
      </details>
    </div>
  );
}
