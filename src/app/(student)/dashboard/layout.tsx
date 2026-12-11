import { redirect } from "next/navigation";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { DashboardHeader } from "@/components/dashboard-header";
import {
  isAuthError,
  requireStudent,
  resolveAuthDestination,
} from "@/lib/auth-guards";
import prisma from "@/lib/prisma";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  let session;
  try {
    session = await requireStudent();
  } catch (error) {
    if (!isAuthError(error)) {
      console.error("Student layout guard failed", error);
      throw error;
    }
    redirect((await resolveAuthDestination()) ?? "/auth/sign-in");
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
