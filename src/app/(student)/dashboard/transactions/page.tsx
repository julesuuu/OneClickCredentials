import { format } from "date-fns";
import {
  AlertCircle,
  Calendar,
  Check,
  CreditCard,
  FileText,
  Plus,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { RequestStatusBadge } from "@/components/dashboard/request-status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { requireFreshSession, requireStudent } from "@/lib/auth-guards";
import { normalizeRole } from "@/lib/account-permissions";
import { getRoleHome } from "@/lib/role-routing";
import prisma from "@/lib/prisma";
import { cn } from "@/lib/utils";
import { canCancelRequest } from "@/lib/request-rules";
import {
  canBookAppointment,
  earliestBookableDate,
  formatDateOnly,
  isPaymentStepComplete,
  isTerminalRequest,
  startOfUtcDay,
} from "@/lib/appointment-rules";
import { canStartCheckout } from "@/lib/payment-rules";
import { summarizeDocuments } from "@/lib/request-documents";
import { CancelControl, ManagePickup } from "./TrackerActions";

const stages = [
  { status: "Pending", label: "Submitted" },
  { status: "Processing", label: "Processing" },
  { status: "Ready", label: "Ready for pickup" },
  { status: "Completed", label: "Completed" },
];

const trackerPriority = new Map([
  ["Ready", 0],
  ["Processing", 1],
  ["Pending", 2],
]);

function ProgressStrip({ current }: { current: number }) {
  return (
    <ol aria-label="Request progress" className="grid grid-cols-4 gap-2">
      {stages.map(({ status, label }, i) => {
        const done = i < current || current === stages.length - 1;
        const isCurrent = i === current && !done;
        return (
          <li
            key={status}
            aria-current={isCurrent ? "step" : undefined}
            className="min-w-0 space-y-1.5"
          >
            <div
              aria-hidden
              className={cn(
                "h-1 w-full rounded-full transition-colors",
                done && "bg-primary",
                isCurrent && "bg-primary/60",
                !done && !isCurrent && "bg-border",
              )}
            />
            <div
              className={cn(
                "flex items-center gap-1 text-xs leading-tight",
                done && "font-medium text-foreground",
                isCurrent && "font-semibold text-primary-text",
                !done && !isCurrent && "text-muted-foreground",
              )}
            >
              {done && (
                <Check aria-hidden className="size-3 shrink-0 text-primary-text" />
              )}
              <span className="sm:truncate">{label}</span>
              <span className="sr-only">
                {done ? "complete" : isCurrent ? "current" : "upcoming"}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ canceled?: string }>;
}) {
  let session;
  try {
    session = await requireStudent();
  } catch {
    // Authoritative fresh role decides the destination: staff roles go to
    // their own homes, everyone else to sign-in. The dashboard layout has
    // normally already redirected staff away from this page.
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
    select: { id: true, isProfileComplete: true },
  });
  if (!profile?.isProfileComplete) redirect("/dashboard/onboarding");
  const requests = await prisma.documentRequest.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    include: {
      items: {
        select: { documentType: { select: { name: true } } },
        orderBy: { documentType: { name: "asc" } },
      },
      payment: {
        select: {
          amount: true,
          status: true,
          channel: true,
          failureReason: true,
        },
      },
      appointment: {
        select: { id: true, date: true, timeSlot: true, status: true },
      },
    },
  });
  // The stable sort preserves newest submission first within each priority.
  requests.sort(
    (a, b) =>
      (trackerPriority.get(a.status) ?? 3) -
      (trackerPriority.get(b.status) ?? 3),
  );
  const { canceled } = await searchParams;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Transactions
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track your document requests, payments, and scheduled pickups.
          </p>
        </div>
        <Button asChild className="w-fit min-h-11 sm:min-h-9">
          <Link href="/dashboard/requests/new">
            <Plus className="size-4" />
            New Request
          </Link>
        </Button>
      </header>

      {canceled === "1" && (
        <Alert role="status">
          <AlertCircle className="size-4" />
          <AlertDescription>
            Checkout canceled — no payment was taken.
          </AlertDescription>
        </Alert>
      )}

      {!requests.length && (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-center">
            <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-muted">
              <FileText className="size-5 text-muted-foreground" />
            </div>
            <h2 className="text-base font-semibold">No requests yet</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Request a Transcript of Records, Diploma, or certificate to track
              its processing and pickup schedule here.
            </p>
            <Button asChild className="mt-5 min-h-11 sm:min-h-9">
              <Link href="/dashboard/requests/new">Start a request</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <ul className="space-y-4">
        {requests.map((request) => {
          const { payment, appointment } = request;
          const rules = {
            requestStatus: request.status,
            paymentStatus: payment?.status ?? null,
            paymentChannel: payment?.channel ?? null,
          };
          const terminal = isTerminalRequest(rules);
          const current = stages.findIndex(
            (stage) => stage.status === request.status,
          );
          const cashDue =
            payment?.status === "Pending" && payment.channel === "CASH";
          const pay =
            payment &&
            canStartCheckout(payment.status, request.status) &&
            !isPaymentStepComplete(rules);
          const book = canBookAppointment({
            ...rules,
            existingAppointmentStatus: appointment?.status ?? null,
          });
          const canManagePickup =
            !terminal &&
            appointment?.status === "Scheduled" &&
            startOfUtcDay(appointment.date) >= earliestBookableDate();
          const canCancel = canCancelRequest({
            ...rules,
            appointmentStatus: appointment?.status ?? null,
          });
          const hasActions = pay || book || canManagePickup || canCancel;
          const documents = summarizeDocuments(
            request.items.map((item) => item.documentType.name),
          );
          const detail = `/dashboard/requests/${request.id}`;
          const statusLabel = stages[current]?.label ?? request.status;
          const refundedCancellation =
            request.status === "Cancelled" && payment?.status === "Refunded";

          return (
            <li key={request.id}>
              <Card className="gap-0 py-0">
                <CardHeader className="gap-2 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <h2 className="wrap-anywhere text-base font-semibold leading-snug">
                        {documents}
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-mono tabular-nums">
                          {request.referenceNumber}
                        </span>
                        {" · "}
                        Submitted {format(request.createdAt, "MMM d, yyyy")}
                      </p>
                    </div>
                    <RequestStatusBadge
                      status={refundedCancellation ? "Refunded" : request.status}
                      label={refundedCancellation ? "Refunded" : statusLabel}
                    />
                  </div>

                  {current >= 0 && (
                    <div className="pt-2">
                      <ProgressStrip current={current} />
                    </div>
                  )}
                </CardHeader>

                <CardContent className="space-y-3 pb-4">
                  {request.status === "Rejected" && request.declineReason && (
                    <Alert variant="destructive">
                      <AlertCircle className="size-4" />
                      <AlertDescription>
                        {request.declineReason}
                      </AlertDescription>
                    </Alert>
                  )}

                  <div className="grid gap-3 rounded-lg border border-border/70 bg-muted/35 p-3 sm:grid-cols-2">
                    <div className="flex items-start gap-2.5">
                      <CreditCard
                        aria-hidden
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-medium text-muted-foreground">
                          Payment
                        </p>
                        <p className="text-sm font-medium">
                          <span className="font-mono font-semibold tabular-nums">
                            ₱
                            {(
                              payment?.amount ?? request.totalPrice
                            ).toLocaleString()}
                          </span>{" "}
                          <span
                            className={cn(
                              "text-xs",
                              payment?.status === "Paid" &&
                                "text-emerald-700 dark:text-emerald-400",
                              payment?.status === "Failed" &&
                                "text-destructive",
                              payment?.status === "Refunded" &&
                                "text-violet-700 dark:text-violet-400",
                              cashDue && "text-amber-700 dark:text-amber-400",
                              payment?.status !== "Paid" &&
                                payment?.status !== "Failed" &&
                                payment?.status !== "Refunded" &&
                                !cashDue &&
                                "text-muted-foreground",
                            )}
                          >
                            {cashDue
                              ? "· Due at pickup"
                              : `· ${payment?.status ?? "Not paid"}`}
                          </span>
                        </p>
                        {payment?.status === "Failed" &&
                          payment.failureReason && (
                            <p className="text-xs text-destructive">
                              {payment.failureReason}
                            </p>
                          )}
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <Calendar
                        aria-hidden
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-medium text-muted-foreground">
                          Pickup
                        </p>
                        {appointment ? (
                          <p className="text-sm">
                            <span className="font-medium tabular-nums">
                              {formatDateOnly(appointment.date, {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                            </span>{" "}
                            <span className="text-xs text-muted-foreground">
                              ({appointment.timeSlot}) · {appointment.status}
                            </span>
                          </p>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            {book
                              ? "Ready to schedule"
                              : terminal
                                ? "Not scheduled"
                                : "Available after payment"}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>

                {hasActions && (
                  <CardFooter className="flex flex-wrap items-center gap-2 bg-muted/25 px-4 py-3">
                    {pay && (
                      <Button asChild className="min-h-11 sm:min-h-9">
                        <Link href={`${detail}?step=payment`}>Pay now</Link>
                      </Button>
                    )}
                    {book && (
                      <Button asChild className="min-h-11 sm:min-h-9">
                        <Link href={`${detail}?step=appointment`}>
                          Schedule pickup
                        </Link>
                      </Button>
                    )}
                    {canManagePickup && (
                      <ManagePickup
                        appointment={appointment}
                        documents={documents}
                        reference={request.referenceNumber}
                      />
                    )}
                    {canCancel && (
                      <div className="sm:ml-auto">
                        <CancelControl
                          kind="request"
                          id={request.id}
                          reference={request.referenceNumber}
                        />
                      </div>
                    )}
                  </CardFooter>
                )}
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
