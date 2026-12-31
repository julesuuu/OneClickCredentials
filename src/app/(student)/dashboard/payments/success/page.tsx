import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2, Clock, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireStudentForRender } from "../../student-render";
import prisma from "@/lib/prisma";
import { reconcileReturn } from "@/lib/checkout-attempts";
import { summarizeDocuments } from "@/lib/request-documents";
import { RefreshPaymentStatus } from "./RefreshPaymentStatus";
export const metadata: Metadata = { title: "Payment status" };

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
  searchParams: Promise<{ paymentId?: string; attemptId?: string }>;
}) {
  const { paymentId, attemptId } = await searchParams;
  if (typeof paymentId !== "string" || !paymentId) redirect("/dashboard/transactions");

  const session = await requireStudentForRender();

  const loadPayment = () => prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      documentRequest: {
        include: {
          items: { select: { documentType: { select: { name: true } } } },
        },
      },
    },
  });

  let payment = await loadPayment();
  if (!payment || payment.documentRequest.userId !== session.user.id) {
    redirect("/dashboard/transactions");
  }

  const id = attemptId ?? payment.currentAttemptId;
  let review = false;
  if (typeof id === "string") {
    try {
      review = (await reconcileReturn(payment.id, id)) === "review";
    } catch (error) {
      console.error("Failed to confirm Xendit session", error);
    }
    payment = await loadPayment();
    if (!payment || payment.documentRequest.userId !== session.user.id) {
      redirect("/dashboard/transactions");
    }
  }
  const { failureReason, status: currentStatus } = payment;
  const viewState: ViewState = review || payment.reviewRequired ? "review" :
    currentStatus === "Failed" && failureReason === "Checkout session expired" ? "expired" :
    viewStateFor(currentStatus);

  const documentName = summarizeDocuments(
    payment.documentRequest.items.map((item) => item.documentType.name),
  );
  const referenceNumber = payment.documentRequest.referenceNumber;
  const amount = payment.amount;

  return (
    <div className="student-payment-success @container/payment mx-auto flex min-h-[calc(100dvh-10rem)] w-full max-w-md items-center justify-center wrap-anywhere">
      <Card className="w-full gap-0 py-0">
        <CardHeader className="border-b border-border/70 py-6 text-center">
          {viewState === "paid" && (
            <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full border border-sidebar-primary/25 bg-sidebar-primary/10 text-sidebar-primary">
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
            {viewState === "review" && "Payment under review"}
            {viewState === "other" && "Payment status"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 py-6">
          {viewState === "paid" && (
            <dl className="space-y-3 rounded-lg border border-border/70 bg-muted/30 p-4 text-sm">
              <div className="flex flex-col gap-0.5 @min-[20rem]/payment:flex-row @min-[20rem]/payment:items-baseline @min-[20rem]/payment:justify-between @min-[20rem]/payment:gap-4">
                <dt className="text-xs font-medium text-muted-foreground">
                  Amount paid
                </dt>
                <dd className="min-w-0 font-mono text-base font-semibold tabular-nums text-foreground @min-[20rem]/payment:text-right">
                  ₱{amount.toLocaleString()}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5 @min-[20rem]/payment:flex-row @min-[20rem]/payment:items-baseline @min-[20rem]/payment:justify-between @min-[20rem]/payment:gap-4">
                <dt className="text-xs font-medium text-muted-foreground">
                  Documents
                </dt>
                <dd className="min-w-0 font-medium text-foreground @min-[20rem]/payment:text-right">
                  {documentName}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5 border-t border-border/60 pt-2.5 @min-[20rem]/payment:flex-row @min-[20rem]/payment:items-baseline @min-[20rem]/payment:justify-between @min-[20rem]/payment:gap-4">
                <dt className="text-xs font-medium text-muted-foreground">
                  Reference
                </dt>
                <dd className="min-w-0 font-mono text-xs tabular-nums text-muted-foreground @min-[20rem]/payment:text-right">
                  {referenceNumber}
                </dd>
              </div>
            </dl>
          )}

          {viewState === "confirming" && (
            <p className="text-center text-sm text-muted-foreground">
              Do not pay again while we wait for confirmation. Check your payment
              status in a moment. If you were charged and the status stays pending,
              contact the registrar.
            </p>
          )}

          {viewState === "failed" && failureReason && (
            <p className="text-center text-sm text-muted-foreground">{failureReason}</p>
          )}

          {(viewState === "failed" || viewState === "expired") && (
            <p className="text-center text-sm text-muted-foreground">
              Check your wallet or bank account. If you were charged or are unsure,
              contact the registrar before paying again. Otherwise, you can try
              again from Transactions.
            </p>
          )}

          {viewState === "review" && (
            <p className="text-center text-sm text-muted-foreground">
              Staff need to check this checkout against your request. Please
              contact the school before paying again.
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
              <RefreshPaymentStatus />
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
