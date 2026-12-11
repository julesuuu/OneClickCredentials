import { redirect } from "next/navigation";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { DashboardHeader } from "@/components/dashboard-header";
import { requireFreshSession, requireStudent } from "@/lib/auth-guards";
import { normalizeRole } from "@/lib/account-permissions";
import { getRoleHome } from "@/lib/role-routing";
import prisma from "@/lib/prisma";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  let session;
  try {
    session = await requireStudent();
  } catch {
    // Staff roles go to their own homes from authoritative fresh role data
    // (admins keep registrar access, superadmins their accounts workspace);
    // unknown/unauthenticated/banned sessions go to sign-in. Impersonated
    // student sessions pass requireStudent above and never reach here.
    let destination = "/auth/sign-in";
    try {
      const fresh = await requireFreshSession();
      const role = normalizeRole(fresh.user.role);
      destination = fresh.session.impersonatedBy
        ? "/dashboard"
        : role
          ? getRoleHome(role)
          : "/auth/sign-in";
    } catch {
      destination = "/auth/sign-in";
    }
    redirect(destination);
  }

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { isProfileComplete: true },
  });

  const canRequest = profile?.isProfileComplete === true;

  return (
    <SidebarProvider defaultOpen={true}>
      <AppSidebar canRequest={canRequest} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden has-[main>[data-request-flow]]:h-dvh">
        <DashboardHeader userId={session.user.id} />
        <main id="main-content" className="flex-1 overflow-auto bg-muted/30 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </SidebarProvider>
  );
}
