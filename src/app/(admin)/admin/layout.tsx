import { redirect } from "next/navigation";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin-sidebar";
import { AdminHeader } from "@/components/admin-header";
import {
  isAuthError,
  logAndRethrowAuthError,
  requireAdmin,
  resolveAuthDestination,
} from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import { earliestBookableDate } from "@/lib/appointment-rules";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  try {
    await requireAdmin();
  } catch (error) {
    if (!isAuthError(error)) {
      logAndRethrowAuthError("Admin layout guard failed", error);
    }
    redirect((await resolveAuthDestination()) ?? "/auth/sign-in");
  }

  // Badge counts mirror dashboard-data.ts definitions exactly.
  const startOfToday = earliestBookableDate();
  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setUTCDate(startOfTomorrow.getUTCDate() + 1);
  const [pendingRequestsCount, pendingPaymentsCount, todaysAppointmentsCount] = await Promise.all([
    prisma.documentRequest.count({ where: { status: "Pending" } }),
    prisma.payment.count({ where: { status: "Pending" } }),
    prisma.appointment.count({
      where: {
        status: "Scheduled",
        date: { gte: startOfToday, lt: startOfTomorrow },
      },
    }),
  ]);

  return (
    <SidebarProvider defaultOpen={true}>
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:rounded-lg focus:bg-background focus:inline-flex focus:min-h-11 focus:items-center focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:ring-1 focus:ring-border focus:outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        Skip to dashboard content
      </a>
      <AdminSidebar
        pendingRequestsCount={pendingRequestsCount}
        pendingPaymentsCount={pendingPaymentsCount}
        todaysAppointmentsCount={todaysAppointmentsCount}
      />
      <div className="flex flex-1 flex-col overflow-hidden min-w-0">
        <AdminHeader />
        <main
          id="admin-main"
          tabIndex={-1}
          className="flex-1 overflow-auto bg-background p-4 outline-none sm:p-6"
        >
          {children}
        </main>
      </div>
    </SidebarProvider>
  );
}
