import {
  Calendar,
  ClipboardList,
  CreditCard,
  FileText,
  Package,
  Tags,
  Users,
} from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardContent } from "@/components/ui/card";
import {
  formatDateOnly,
  todayKeyInManila,
} from "@/lib/appointment-rules";
import { AdminActivityFeed } from "./AdminActivityFeed";
import { getAdminDashboardData } from "./actions";
import { NeedsAttention, type AttentionItem } from "./NeedsAttention";
import { summarizeDocuments } from "@/lib/request-documents";

const requestStatuses = [
  "Pending",
  "Processing",
  "Ready",
  "Completed",
] as const;

export default async function AdminDashboardPage() {
  const data = await getAdminDashboardData();

  const statusTotal = requestStatuses.reduce(
    (sum, status) => sum + (data.statusBreakdown[status] ?? 0),
    0,
  );

  const nextAppointmentLabel = data.nextAppointment
    ? `Next: ${formatDateOnly(data.nextAppointment.date, { month: "short", day: "numeric" })} • ${summarizeDocuments(
        data.nextAppointment.documentRequest.items.map(
          (item) => item.documentType.name,
        ),
      )}`
    : "No upcoming appointments";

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
      href: "/admin/payments?status=Pending",
      icon: CreditCard,
      tone: "warning",
    },
    {
      key: "today-appointments",
      label: "Pickups today",
      description: "Scheduled student pickups",
      count: data.todaysAppointments,
      href: "/admin/appointments",
      icon: Calendar,
      tone: "info",
    },
  ];

  const attentionItems = allAttentionItems.filter((item) => item.count > 0);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
        <p className="text-muted-foreground mt-1">
          {formatDateOnly(todayKeyInManila(), {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
          })}
        </p>
      </div>

      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <StatCard
          label="Total Students"
          value={data.totalStudents}
          subtitle={`${data.newStudentsThisMonth} new this month`}
          icon={Users}
          colorVariant="blue"
          href="/admin/students"
        />
        <StatCard
          label="Active Requests"
          value={data.activeRequests}
          subtitle="Pending or processing"
          icon={FileText}
          colorVariant="blue"
          href="/admin/requests"
        />
        <StatCard
          label="Ready for Pickup"
          value={data.readyForPickup}
          subtitle="Ready to collect"
          icon={Package}
          colorVariant="green"
          href="/admin/requests"
        />
        <StatCard
          label="Today's Appointments"
          value={data.todaysAppointments}
          subtitle={nextAppointmentLabel}
          icon={Calendar}
          colorVariant="blue"
          href="/admin/appointments"
        />
        <StatCard
          label="Payments Pending Review"
          value={data.pendingPayments}
          subtitle={`₱${data.pendingPaymentTotal.toLocaleString()} awaiting review`}
          icon={CreditCard}
          colorVariant="yellow"
          href="/admin/payments"
        />
        <StatCard
          label="Document Types"
          value={data.activeDocumentTypes}
          subtitle={`${data.inactiveDocumentTypes} inactive`}
          icon={Tags}
          colorVariant="green"
          href="/admin/document-types"
        />
      </div>

      <NeedsAttention items={attentionItems} />

      <div className="grid gap-6 grid-cols-1 lg:grid-cols-2">
        <AdminActivityFeed items={data.recentActivity} />

        <Card>
          <CardContent className="p-6">
            <h2 className="text-lg font-semibold mb-4">
              Requests by Status
            </h2>
            <div className="space-y-4">
              {requestStatuses.map((status) => {
                const count = data.statusBreakdown[status] ?? 0;
                const pct = statusTotal > 0 ? (count / statusTotal) * 100 : 0;

                return (
                  <div key={status}>
                    <div className="flex justify-between text-sm mb-1">
                      <span>{status}</span>
                      <span className="text-muted-foreground">{count}</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor:
                            status === "Pending"
                              ? "var(--color-warning, #f59e0b)"
                              : status === "Processing"
                                ? "var(--color-info, #3b82f6)"
                                : status === "Ready"
                                  ? "var(--color-success, #22c55e)"
                                  : "var(--color-muted-foreground, #6b7280)",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
