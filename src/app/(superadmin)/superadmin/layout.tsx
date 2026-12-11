import { redirect } from "next/navigation";
import { SidebarProvider } from "@/components/ui/sidebar";
import { SuperadminSidebar } from "@/components/superadmin-sidebar";
import { SuperadminHeader } from "@/components/superadmin-header";
import {
  isAuthError,
  requireSuperadmin,
  resolveAuthDestination,
} from "@/lib/auth-guards";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  try {
    await requireSuperadmin();
  } catch (error) {
    if (!isAuthError(error)) {
      console.error("Superadmin layout guard failed", error);
      throw error;
    }
    redirect((await resolveAuthDestination()) ?? "/auth/sign-in");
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
