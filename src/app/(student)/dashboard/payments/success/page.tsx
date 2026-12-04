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
    <div className="container mx-auto flex min-h-[60vh] items-center justify-center py-10">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          {viewState === "paid" && (
            <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-green-600" />
          )}
          {viewState === "confirming" && (
            <Clock className="mx-auto mb-3 h-12 w-12 text-amber-500" />
          )}
          {viewState === "review" && (
            <AlertTriangle className="mx-auto mb-3 h-12 w-12 text-amber-500" />
          )}
          {(viewState === "failed" ||
            viewState === "expired" ||
            viewState === "other") && (
            <XCircle className="mx-auto mb-3 h-12 w-12 text-destructive" />
          )}
          <CardTitle>
            {viewState === "paid" && "Payment confirmed"}
            {viewState === "confirming" && "We're confirming your payment"}
            {viewState === "failed" && "Payment failed"}
            {viewState === "expired" && "Checkout expired"}
            {viewState === "review" && "Payment received — under review"}
            {viewState === "other" && "Payment status"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-center">
          {viewState === "paid" && (
            <>
              <p className="text-muted-foreground">
                ₱{amount.toLocaleString()} for {documentName} has been received.
              </p>
              <p className="font-mono text-sm text-muted-foreground">
                {referenceNumber}
              </p>
            </>
          )}

          {viewState === "confirming" && (
            <p className="text-muted-foreground">
              We have not received the confirmation yet. Refresh this page in a
              moment, or check the payments page.
            </p>
          )}

          {viewState === "failed" && (
            <p className="text-muted-foreground">
              {failureReason ?? "The payment did not go through."} You can try
              again from the payments page.
            </p>
          )}

          {viewState === "expired" && (
            <p className="text-muted-foreground">
              The checkout session expired. Start a new payment from the
              payments page.
            </p>
          )}

          {viewState === "review" && (
            <p className="text-muted-foreground">
              We received a payment, but the amount or currency does not match
              this application. An admin will review it before it is marked paid.
            </p>
          )}

          {viewState === "other" && (
            <p className="text-muted-foreground">
              This payment is {currentStatus.toLowerCase()}. See the payments
              page for details.
            </p>
          )}

          <div className="flex flex-col gap-2">
            {viewState === "confirming" && (
              <Button asChild variant="outline">
                <Link
                  href={`/dashboard/payments/success?paymentId=${payment.id}`}
                >
                  Refresh
                </Link>
              </Button>
            )}
            {viewState === "paid" ? (
              <>
                <Button asChild>
                  <Link
                    href={`/dashboard/applications/${payment.documentRequest.id}`}
                  >
                    Continue to appointment
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/dashboard/transactions">Back to transactions</Link>
                </Button>
              </>
            ) : (
              <Button asChild>
                <Link href="/dashboard/transactions">Back to transactions</Link>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
