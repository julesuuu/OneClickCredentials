import type { Metadata } from "next";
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
  CardHeader,
} from "@/components/ui/card";
import {
  isAuthError,
  logAndRethrowAuthError,
  resolveAuthDestination,
} from "@/lib/auth-guards";
import { getTransactionPage } from "./transaction-page";
import { getProfileCompletion, requireStudentForRender } from "../student-render";
import { cn } from "@/lib/utils";
import { canCancelRequestWithCheckout } from "@/lib/request-rules";
import { checkoutState } from "@/lib/request-confirmation";
import {
  canBookAppointment,
  earliestBookableDate,
  formatDateOnly,
  todayKeyInManila,
  isPaymentStepComplete,
  isTerminalRequest,
  startOfUtcDay,
} from "@/lib/appointment-rules";
import { canStartCheckout } from "@/lib/payment-rules";
import { summarizeDocuments } from "@/lib/request-documents";
import { CancelControl, TrackerFooter } from "./TrackerActions";
import { ClaimStub } from "./claim-stub";

export const metadata: Metadata = { title: "Track requests" };

const paymentAction = {
  NONE: "Pay now",
  INACTIVE: "Pay now",
  ACTIVE: "Manage checkout",
  STARTING: "Manage checkout",
  UNKNOWN: "Check payment status",
  COMPLETED: "Check payment status",
};

const stages = [
  { status: "Pending", label: "Submitted" },
  { status: "Processing", label: "Processing" },
  { status: "Ready", label: "Ready" },
  { status: "Completed", label: "Completed" },
];

function ProgressStrip({ current }: { current: number }) {
  return (
    <ol
      aria-label="Request progress"
      className={cn(
        "grid gap-x-1 gap-y-2 @min-[9rem]/transactions:grid-cols-2",
        // Let Ready give space to longer labels before equal columns fit.
        "@min-[16rem]/transactions:grid-cols-[repeat(4,auto)]",
        "@min-[27rem]/transactions:grid-cols-4 @min-[27rem]/transactions:gap-2",
      )}
    >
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
                "h-1.5 w-full rounded-full transition-colors",
                done || isCurrent ? "bg-sidebar-primary" : "bg-border",
              )}
            />
            <div
              className={cn(
                "flex flex-wrap items-center gap-1 text-xs leading-4 wrap-anywhere sm:text-[0.8125rem]",
                done && "@max-[16rem]/transactions:flex-col @max-[16rem]/transactions:items-start",
                done && "font-medium text-foreground",
                isCurrent && "font-semibold text-sidebar-primary",
                !done && !isCurrent && "text-muted-foreground",
              )}
            >
              {done && (
                <Check
                  aria-hidden
                  className="size-3.5 shrink-0 text-sidebar-primary @min-[16rem]/transactions:@max-[24rem]/transactions:hidden"
                />
              )}
              <span>{label}</span>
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
  searchParams: Promise<{ canceled?: string; page?: string | string[] }>;
}) {
  let session;
  try {
    session = await requireStudentForRender();
  } catch (error) {
    if (!isAuthError(error)) {
      logAndRethrowAuthError("Transactions page guard failed", error);
    }
    redirect((await resolveAuthDestination()) ?? "/auth/sign-in");
  }
  if (!(await getProfileCompletion(session.user.id))) redirect("/dashboard/onboarding");
  const { canceled, page: requestedPage } = await searchParams;
  const { requests, page, hasNext } = await getTransactionPage(session.user.id, requestedPage);
  if (page > 1 && !requests.length) redirect("/dashboard/transactions");
  return (
    <div className="student-transactions @container/transactions mx-auto max-w-3xl space-y-6 wrap-anywhere">
      <header className="flex flex-col gap-3 @min-[30rem]/transactions:flex-row @min-[30rem]/transactions:items-center @min-[30rem]/transactions:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Track requests
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track your document requests, payments, and scheduled pickups.
          </p>
        </div>
        {requests.length > 0 && (
          <Button asChild variant="outline" className="w-full @min-[30rem]/transactions:w-auto">
            <Link href="/dashboard/requests/new">
              <Plus className="size-4" />
              Request documents
            </Link>
          </Button>
        )}
      </header>

      {canceled === "1" && (
        <Alert role="status">
          <AlertCircle className="size-4" />
          <AlertDescription>
            Check your request’s payment status before paying again. If you were
            charged and the payment is still pending, contact the registrar.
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
              Choose a document to start a request. You can track its progress here.
            </p>
            <Button asChild className="mt-5 min-h-11 sm:min-h-9">
              <Link href="/dashboard/requests/new">Request documents</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <ul className="space-y-5">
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
            !payment?.reviewRequired && payment?.status === "Pending" && payment.channel === "CASH";
          const pay =
            payment && !payment.reviewRequired &&
            canStartCheckout(payment.status, request.status) &&
            !isPaymentStepComplete(rules);
          const book = !payment?.reviewRequired && canBookAppointment({
            ...rules,
            existingAppointmentStatus: appointment?.status ?? null,
          });
          const canManagePickup =
            !terminal &&
            appointment?.status === "Scheduled" &&
            startOfUtcDay(appointment.date) >= earliestBookableDate();
          const checkout = payment
            ? checkoutState(payment)
            : "NONE";
          const canCancel = canCancelRequestWithCheckout({
            ...rules,
            appointmentStatus: appointment?.status ?? null,
            checkout,
          });
          const ready = request.status === "Ready";
          const hasActions = ready || pay || book || canManagePickup || canCancel;
          const documents = summarizeDocuments(request.documents);
          const detail = `/dashboard/requests/${request.id}`;
          const statusLabel = stages[current]?.label ?? request.status;
          const refundedCancellation =
            request.status === "Cancelled" && payment?.status === "Refunded";

          return (
            <li key={request.id}>
              <Card className="gap-0 py-0">
                <CardHeader className="gap-3 py-4 sm:px-5 sm:py-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 basis-full space-y-1 @min-[24rem]/transactions:basis-auto">
                      <h2 className="wrap-anywhere text-base font-semibold leading-snug">
                        <Link
                          id={request.referenceNumber}
                          href={detail}
                          aria-label={`${documents}, ${request.referenceNumber}`}
                          className="inline-flex min-h-11 max-w-full items-center rounded-sm outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring lg:min-h-8"
                        >
                          {documents}
                        </Link>
                      </h2>
                      <p className="text-[0.8125rem] leading-5 wrap-anywhere text-muted-foreground">
                        <span className="font-mono tabular-nums">
                          {request.referenceNumber}
                        </span>
                        {" · "}
                        Submitted {formatDateOnly(todayKeyInManila(request.createdAt))}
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

                <CardContent className="space-y-3 pb-4 sm:px-5 sm:pb-5">
                  {request.status === "Rejected" && (
                    <Alert variant="destructive">
                      <AlertCircle className="size-4" />
                      <AlertDescription>
                        {request.declineReason && <p>{request.declineReason}</p>}
                        <p>Contact the registrar with your request reference for next steps.</p>
                      </AlertDescription>
                    </Alert>
                  )}

                  <div className="grid gap-4 rounded-lg bg-secondary p-4 @min-[32rem]/transactions:grid-cols-2">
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
                          <span className="text-base font-semibold tabular-nums">
                            ₱
                            {(
                              payment?.amount ?? request.totalPrice
                            ).toLocaleString("en-PH")}
                          </span>{" "}
                          <span
                            className={cn(
                              "text-xs",
                              payment?.status === "Paid" &&
                                "text-emerald-700 dark:text-emerald-400",
                              payment?.status === "Failed" &&
                                "text-destructive-text",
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
                            {payment?.reviewRequired ? "· Under review. Please don’t pay again." : cashDue
                              ? "· Due at pickup"
                              : `· ${payment?.status ?? "Not paid"}`}
                          </span>
                        </p>
                        {!payment?.reviewRequired && payment?.status === "Failed" &&
                          payment.failureReason && (
                            <p className="text-xs text-destructive-text">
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
                                : payment?.reviewRequired
                                  ? "Payment review in progress. Wait before scheduling pickup."
                                  : "Available after payment"}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>

                <TrackerFooter
                  reference={request.referenceNumber}
                  hasActions={hasActions}
                  pickup={canManagePickup ? appointment : null}
                  documents={documents}
                >
                  {ready && (
                    <ClaimStub
                      reference={request.referenceNumber}
                      student={request.fullName}
                      studentNumber={request.studentNumber}
                      documents={request.documents}
                      amount={payment?.amount ?? request.totalPrice}
                      reviewRequired={payment?.reviewRequired ?? false}
                      payment={cashDue ? "Due at pickup" : payment?.status ?? "Not paid"}
                      pickup={appointment?.status === "Scheduled"
                        ? `${formatDateOnly(appointment.date)} · ${appointment.timeSlot}`
                        : "Not scheduled"}
                    />
                  )}
                  {pay && (
                    <Button asChild variant={ready ? "outline" : "default"} className="min-h-11 sm:min-h-9">
                      <Link href={`${detail}?step=payment`}>{paymentAction[checkout]}</Link>
                    </Button>
                  )}
                  {book && (
                    <Button asChild variant={ready ? "outline" : "default"} className="min-h-11 sm:min-h-9">
                      <Link href={`${detail}?step=appointment`}>
                        Schedule pickup
                      </Link>
                    </Button>
                  )}
                  {canCancel && (
                    <div className="@min-[38rem]/transactions:ml-auto">
                      <CancelControl
                        kind="request"
                        id={request.id}
                        reference={request.referenceNumber}
                        revision={request.revision}
                      />
                    </div>
                  )}
                </TrackerFooter>
              </Card>
            </li>
          );
        })}
      </ul>
      {(page > 1 || hasNext) && (
        <nav aria-label="Request history" className="flex flex-wrap items-center justify-between gap-2">
          <Button asChild variant="outline" size="sm" className="min-h-11">
            {page > 1 ? (
              <Link href={page === 2 ? "/dashboard/transactions" : `?page=${page - 1}`}
                prefetch={false} rel="prev">Previous</Link>
            ) : (
              <button disabled>Previous</button>
            )}
          </Button>
          <span aria-current="page" className="text-sm tabular-nums">Page {page}</span>
          <Button asChild variant="outline" size="sm" className="min-h-11">
            {hasNext ? (
              <Link href={`?page=${page + 1}`} prefetch={false} rel="next">Next</Link>
            ) : (
              <button disabled>Next</button>
            )}
          </Button>
        </nav>
      )}
    </div>
  );
}
