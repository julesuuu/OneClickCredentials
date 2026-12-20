import { redirect } from "next/navigation";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { DashboardHeader } from "@/components/dashboard-header";
import {
  isAuthError,
  logAndRethrowAuthError,
  requireStudent,
  resolveAuthDestination,
} from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import "@/app/workspace-theme.css";
import "./student-theme.css";
import { isPaymentStepComplete } from "@/lib/appointment-rules";
import {
  canStartCheckout,
  PAYABLE_PAYMENT_STATUSES,
  UNPAYABLE_REQUEST_STATUSES,
} from "@/lib/payment-rules";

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
      logAndRethrowAuthError("Student layout guard failed", error);
    }
    redirect((await resolveAuthDestination()) ?? "/auth/sign-in");
  }

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { isProfileComplete: true },
  });

  const canRequest = profile?.isProfileComplete === true;

  // Sidebar status signals reuse the Transactions page definitions verbatim:
  // ready = status "Ready"; payment due = the page's `pay` predicate.
  const [readyCount, paymentCandidates] = await Promise.all([
    prisma.documentRequest.count({
      where: { userId: session.user.id, status: "Ready" },
    }),
    prisma.documentRequest.findMany({
      where: {
        userId: session.user.id,
        status: { notIn: [...UNPAYABLE_REQUEST_STATUSES] },
        payment: { status: { in: [...PAYABLE_PAYMENT_STATUSES] } },
      },
      select: {
        status: true,
        payment: { select: { status: true, channel: true } },
      },
    }),
  ]);
  const paymentDueCount = paymentCandidates.filter(
    (request) =>
      request.payment &&
      canStartCheckout(request.payment.status, request.status) &&
      !isPaymentStepComplete({
        paymentStatus: request.payment.status,
        paymentChannel: request.payment.channel,
      }),
  ).length;

  return (
    <SidebarProvider defaultOpen={true} data-student-theme="">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-lg focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:ring-1 focus:ring-border focus:outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        Skip to dashboard content
      </a>
      <AppSidebar
        canRequest={canRequest}
        readyCount={readyCount}
        paymentDueCount={paymentDueCount}
      />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden has-[main>[data-request-flow]]:h-dvh">
        <DashboardHeader userId={session.user.id} />
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 overflow-auto bg-background p-4 outline-none sm:p-6"
        >
          {children}
        </main>
      </div>
    </SidebarProvider>
  );
}
