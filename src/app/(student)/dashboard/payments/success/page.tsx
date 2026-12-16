import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2, Clock, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireStudent } from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/xendit";
import { validatePaymentAmount } from "@/lib/payment-rules";
import { buildExternalEventId } from "@/lib/payment-events";
import { summarizeDocuments } from "@/lib/request-documents";
import {
  confirmPaymentFailed,
  confirmPaymentPaid,
  recordAmountMismatch,
} from "@/lib/payments";

type ViewState =
  | "paid"
  | "confirming"
  | "failed"
  | "expired"
  | "review"
  | "other";

function viewStateFor(status: string): ViewState {
  if (status === "Paid") return "paid";
  if (status === "Failed") return "failed";
  if (status === "Refunded" || status === "Cancelled") return "other";
  return "confirming";
}

export default async function PaymentSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ paymentId?: string }>;
}) {
  const { paymentId } = await searchParams;
  if (!paymentId) redirect("/dashboard/transactions");

  const session = await requireStudent();

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      documentRequest: {
        include: {
          items: { select: { documentType: { select: { name: true } } } },
        },
      },
    },
  });

  if (!payment || payment.documentRequest.userId !== session.user.id) {
    redirect("/dashboard/transactions");
  }

  const hasXenditSession =
    payment.provider === "xendit" && Boolean(payment.providerCheckoutId);

  let viewState: ViewState =
    payment.status === "Paid"
      ? "paid"
      : payment.status === "Refunded" || payment.status === "Cancelled"
        ? "other"
        : payment.status === "Failed" && !hasXenditSession
          ? "failed"
          : "confirming";
  let failureReason = payment.failureReason;
  let currentStatus = payment.status;

  const readCurrentState = async () =>
    prisma.payment.findUnique({
      where: { id: payment.id },
      select: { status: true, failureReason: true },
    });

  const shouldCheck =
    hasXenditSession &&
    (payment.status === "Pending" || payment.status === "Failed");

  if (shouldCheck && payment.providerCheckoutId) {
    try {
      const xenditSession = await getSession(payment.providerCheckoutId);

      if (xenditSession.status === "COMPLETED") {
        const validation = validatePaymentAmount({
          paymentAmount: payment.amount,
          paidAmount: xenditSession.amount,
          currency: xenditSession.currency,
        });

        if (!validation.valid) {
          const flagged = await recordAmountMismatch(payment.id, {
            expectedAmount: payment.amount,
            receivedAmount: xenditSession.amount,
            currency: xenditSession.currency,
            source: "return_page",
            externalEventId: buildExternalEventId(
              "return",
              payment.providerCheckoutId,
              "mismatch",
            ),
            metadata: {
              sessionId: payment.providerCheckoutId,
              reason: validation.reason,
            },
          });

          if (flagged) {
            viewState = "review";
          } else {
            const current = await readCurrentState();
            failureReason = current?.failureReason ?? failureReason;
            currentStatus = current?.status ?? currentStatus;
            viewState = current ? viewStateFor(current.status) : viewState;
          }
        } else {
          const transitioned = await confirmPaymentPaid(
            payment.id,
            {
              providerPaymentId: xenditSession.payment_id,
              paymentMethodType: payment.channel,
            },
            {
              actor: { type: "System" },
              source: "return_page",
              externalEventId: buildExternalEventId(
                "return",
                payment.providerCheckoutId,
                "paid",
              ),
              message: "Payment confirmed.",
              metadata: { sessionId: payment.providerCheckoutId },
            },
          );

          if (transitioned) {
            viewState = "paid";
            currentStatus = "Paid";
          } else {
            const current = await readCurrentState();
            failureReason = current?.failureReason ?? failureReason;
            currentStatus = current?.status ?? currentStatus;
            viewState = current ? viewStateFor(current.status) : viewState;
          }
        }
      } else if (xenditSession.status === "EXPIRED") {
        if (payment.status === "Pending") {
          const transitioned = await confirmPaymentFailed(
            payment.id,
            "Checkout session expired",
            {
              actor: { type: "System" },
              source: "return_page",
              externalEventId: buildExternalEventId(
                "return",
                payment.providerCheckoutId,
                "expired",
              ),
              message: "Checkout session expired.",
              metadata: { sessionId: payment.providerCheckoutId },
            },
          );

          if (transitioned) {
            viewState = "expired";
            currentStatus = "Failed";
          } else {
            const current = await readCurrentState();
            failureReason = current?.failureReason ?? failureReason;
            currentStatus = current?.status ?? currentStatus;
            viewState = current ? viewStateFor(current.status) : viewState;
          }
        } else {
          viewState = "failed";
        }
      } else {
        viewState = payment.status === "Failed" ? "failed" : "confirming";
      }
    } catch (error) {
      console.error("Failed to confirm Xendit session", error);
      if (payment.status === "Failed") {
        viewState = "failed";
      }
    }
  }

  const documentName = summarizeDocuments(
    payment.documentRequest.items.map((item) => item.documentType.name),
  );
  const referenceNumber = payment.documentRequest.referenceNumber;
  const amount = payment.amount;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-10rem)] w-full max-w-md items-center justify-center">
      <Card className="w-full gap-0 py-0">
        <CardHeader className="border-b border-border/70 py-6 text-center">
          {viewState === "paid" && (
            <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full border border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="size-6" />
            </div>
          )}
          {viewState === "confirming" && (
            <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full border border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400">
              <Clock className="size-6" />
            </div>
          )}
          {viewState === "review" && (
            <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full border border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400">
              <AlertTriangle className="size-6" />
            </div>
          )}
          {(viewState === "failed" ||
            viewState === "expired" ||
            viewState === "other") && (
            <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full border border-destructive/25 bg-destructive/10 text-destructive">
              <XCircle className="size-6" />
            </div>
          )}
          <CardTitle as="h1" className="text-lg font-semibold">
            {viewState === "paid" && "Payment confirmed"}
            {viewState === "confirming" && "We're confirming your payment"}
            {viewState === "failed" && "Payment failed"}
            {viewState === "expired" && "Checkout expired"}
            {viewState === "review" && "Payment received — under review"}
            {viewState === "other" && "Payment status"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 py-6">
          {viewState === "paid" && (
            <div className="space-y-3 rounded-lg border border-border/70 bg-muted/30 p-4 text-sm">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-xs font-medium text-muted-foreground">
                  Amount paid
                </span>
                <span className="font-mono text-base font-semibold tabular-nums text-foreground">
                  ₱{amount.toLocaleString()}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-xs font-medium text-muted-foreground">
                  Documents
                </span>
                <span className="text-right font-medium text-foreground">
                  {documentName}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-t border-border/60 pt-2.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Reference
                </span>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {referenceNumber}
                </span>
              </div>
            </div>
          )}

          {viewState === "confirming" && (
            <p className="text-center text-sm text-muted-foreground">
              We have not received the confirmation yet. Refresh this page in a
              moment, or check your transactions tracker.
            </p>
          )}

          {viewState === "failed" && (
            <p className="text-center text-sm text-muted-foreground">
              {failureReason ?? "The payment did not go through."} You can try
              again from your transactions tracker.
            </p>
          )}

          {viewState === "expired" && (
            <p className="text-center text-sm text-muted-foreground">
              The checkout session expired. Start a new payment from your
              transactions tracker.
            </p>
          )}

          {viewState === "review" && (
            <p className="text-center text-sm text-muted-foreground">
              We received a payment, but the amount or currency does not match
              this request. An admin will review it before it is marked paid.
            </p>
          )}

          {viewState === "other" && (
            <p className="text-center text-sm text-muted-foreground">
              This payment is {currentStatus.toLowerCase()}. See your
              transactions tracker for details.
            </p>
          )}

          <div className="flex flex-col gap-2">
            {viewState === "confirming" && (
              <Button
                asChild
                variant="outline"
                className="min-h-11 sm:min-h-10"
              >
                <Link
                  href={`/dashboard/payments/success?paymentId=${payment.id}`}
                >
                  Refresh
                </Link>
              </Button>
            )}
            {viewState === "paid" ? (
              <>
                <Button asChild className="min-h-11 sm:min-h-10">
                  <Link
                    href={`/dashboard/requests/${payment.documentRequest.id}`}
                  >
                    Continue to appointment
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="min-h-11 sm:min-h-10"
                >
                  <Link href="/dashboard/transactions">
                    Back to transactions
                  </Link>
                </Button>
              </>
            ) : (
              <Button asChild className="min-h-11 sm:min-h-10">
                <Link href="/dashboard/transactions">Back to transactions</Link>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
