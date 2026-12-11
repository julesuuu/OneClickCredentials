import { redirect } from "next/navigation";
import { SidebarProvider } from "@/components/ui/sidebar";
import { SuperadminSidebar } from "@/components/superadmin-sidebar";
import { SuperadminHeader } from "@/components/superadmin-header";
import { requireFreshSession, requireSuperadmin } from "@/lib/auth-guards";
import { normalizeRole } from "@/lib/account-permissions";
import { getRoleHome } from "@/lib/role-routing";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  try {
    await requireSuperadmin();
  } catch {
    // Resolve the destination from authoritative fresh role data so each
    // known role lands on its own home (never back here), unknown roles and
    // unauthenticated/banned sessions land on sign-in, and an impersonated
    // session returns to the effective student's dashboard.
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
      <SuperadminSidebar />
      <div className="flex flex-1 flex-col overflow-hidden min-w-0">
        <SuperadminHeader />
        <main className="flex-1 overflow-auto p-6">{children}</main>
      </div>
    </SidebarProvider>
  );
}
