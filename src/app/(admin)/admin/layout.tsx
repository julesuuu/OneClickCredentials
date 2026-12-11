import { redirect } from "next/navigation";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin-sidebar";
import { AdminHeader } from "@/components/admin-header";
import { requireAdmin, requireFreshSession } from "@/lib/auth-guards";
import { normalizeRole } from "@/lib/account-permissions";
import { getRoleHome } from "@/lib/role-routing";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  try {
    await requireAdmin();
  } catch {
    // Send each role to its own home from authoritative fresh role data:
    // students (including impersonated sessions) to /dashboard, superadmins
    // to /superadmin/accounts, unknown/unauthenticated/banned to sign-in.
    // No destination routes back here for a non-admin, so no loops.
    let destination = "/auth/sign-in";
    try {
      const session = await requireFreshSession();
      const role = normalizeRole(session.user.role);
      destination = session.session.impersonatedBy
        ? "/dashboard"
        : role
          ? getRoleHome(role)
          : "/auth/sign-in";
    } catch {
      destination = "/auth/sign-in";
    }
    redirect(destination);
  }

  return (
    <SidebarProvider defaultOpen={true}>
      <AdminSidebar />
      <div className="flex flex-1 flex-col overflow-hidden min-w-0">
        <AdminHeader />
        <main className="flex-1 overflow-auto p-6">{children}</main>
      </div>
    </SidebarProvider>
  );
}
