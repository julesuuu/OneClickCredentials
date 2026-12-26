import { redirect } from "next/navigation";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin-sidebar";
import { AdminHeader } from "@/components/admin-header";
import {
  isAuthError,
  logAndRethrowAuthError,
  resolveAuthDestination,
} from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import { requireAdminForRender, todaysSchedule } from "./admin-render";
import "@/app/workspace-theme.css";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  try {
    await requireAdminForRender();
  } catch (error) {
    if (!isAuthError(error)) {
      logAndRethrowAuthError("Admin layout guard failed", error);
    }
    redirect((await resolveAuthDestination()) ?? "/auth/sign-in");
  }

  // Workspace badges report all pending requests/payments and today's schedule.
  const [pendingRequestsCount, pendingPaymentsCount, todaysAppointmentsCount] = await Promise.all([
    prisma.documentRequest.count({ where: { status: "Pending" } }),
    prisma.payment.count({ where: { status: "Pending" } }),
    todaysSchedule().count,
  ]);

  return (
    <SidebarProvider
      defaultOpen={true}
      data-admin-theme=""
      style={{ "--sidebar-width": "15rem" } as React.CSSProperties}
    >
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
      <div className="group/admin-shell flex min-w-0 flex-1 flex-col overflow-hidden">
        <AdminHeader />
        <main
          id="admin-main"
          tabIndex={-1}
          className="flex-1 overflow-auto bg-background px-4 pt-3 pb-4 outline-none sm:px-6 sm:pb-6 max-md:[&_[data-admin-page-heading]]:sr-only md:[&_[data-admin-page-heading]]:hidden"
        >
          {children}
        </main>
      </div>
    </SidebarProvider>
  );
}
