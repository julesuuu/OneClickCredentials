import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { DashboardHeader } from "@/components/dashboard-header";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/auth/sign-in");
  }

  if (session.user.role === "admin") {
    redirect("/admin");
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
