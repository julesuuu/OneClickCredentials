"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { formatDateOnly } from "@/lib/appointment-rules";
import type { CheckoutState } from "@/lib/request-rules";
import { endCheckout, refreshCheckout, selectCashPayment } from "../flow-actions";
import type { RequestFlowData } from "./flow-types";

import {
  PaymentChoices,
  availableChannel,
  labelFor,
  paymentGuidance,
} from "../new/PaymentChoices";
import type { Confirmation } from "../actions";

type Channel = Confirmation["channel"];

function joinOptions(options: string[]): string {
  if (options.length < 2) return options.join("");
  return `${options.slice(0, -1).join(", ")} or ${options[options.length - 1]}`;
}

/**
 * Recovery copy must only promise edits/cancellation the server actually
 * allows (e.g. the cash lock or a booked appointment can forbid both).
 */
export function inactiveCheckoutMessage(
  flow: Pick<RequestFlowData, "canEdit" | "canCancel">,
): string {
  const options = ["continue with a new payment method"];
  if (flow.canEdit) options.push("go back to edit your documents");
  if (flow.canCancel) options.push("go back to cancel the request");
  return (
    "Your previous online checkout is no longer active. " +
    "If you were charged or are unsure, contact the registrar before paying again. " +
    `Otherwise, you can ${joinOptions(options)}.`
  );
}

export function endCheckoutMessage(
  flow: Pick<RequestFlowData, "canEdit" | "canCancel">,
): string {
  const options = ["pay another way"];
  if (flow.canEdit) options.push("edit your documents");
  if (flow.canCancel) options.push("cancel the request");
  return `This ends the abandoned checkout session only — your request stays saved. Once the provider confirms it is inactive, you can ${joinOptions(options)}.`;
}

/** Notice for an end-checkout that did not actually end the checkout. */
export function endCheckoutNotice(state: CheckoutState): string | null {
  if (state === "INACTIVE" || state === "NONE") return null;
  if (state === "UNKNOWN")
    return "We couldn't confirm whether your online checkout ended. Refresh the status before trying another payment method.";
  if (state === "COMPLETED")
    return "Your online payment completed and is being verified. Refresh the status in a moment.";
  return "Your checkout is still active and wasn't ended. Resume it or refresh the status.";
}

export function PaymentStep({
  flow,
  checkoutFailed,
  onContinue,
}: {
  flow: RequestFlowData;
  checkoutFailed?: boolean;
  onContinue: () => void;
}) {
  const router = useRouter();
  const payment = flow.payment;
  const [selected, setSelected] = useState<Channel | null>(
    (payment?.channel as Channel | null) ?? null,
  );
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [checking, startCheck] = useTransition();
  const checkedRequest = useRef<string | null>(null);
  const requestId = flow.request.id;

  const checkStatus = useCallback((manual: boolean) => {
    startCheck(async () => {
      try {
        const state = await refreshCheckout(requestId);
        if (manual && state === "UNKNOWN") {
          toast.warning("Payment still needs verification by the registrar.");
        }
        if (manual || state !== flow.checkout) router.refresh();
      } catch {
        toast.warning("Could not check your payment. Please try again later.");
      }
    });
  }, [flow.checkout, requestId, router]);

  useEffect(() => {
    if (
      !flow.canVerifyCheckout ||
      !["ACTIVE", "UNKNOWN"].includes(flow.checkout) ||
      checkedRequest.current === requestId
    ) return;
    checkedRequest.current = requestId;
    checkStatus(false);
  }, [flow.canVerifyCheckout, flow.checkout, requestId, checkStatus]);

  const submitting = isPending || isRedirecting;
  const busy = submitting || checking;
  // Keep the refresh control focusable while blocking repeat activations.
  const refreshProps = {
    "aria-live": "polite",
    "aria-disabled": busy,
    onClick: () => {
      if (busy) return;
      if (payment && flow.checkout === "UNKNOWN" && flow.canVerifyCheckout) checkStatus(true);
      else startCheck(() => router.refresh());
    },
  } as const;
  const refreshLabel = checking ? "Checking…" : "Refresh status";

  const openCheckout = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    setIsRedirecting(true);
    try {
      // Xendit short links redirect across hosts. Navigate as a page, just
      // like initial checkout, without relaxing the site's form-action CSP.
      const response = await fetch(form.action, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: new FormData(form),
        redirect: "error",
        signal: AbortSignal.timeout(45000),
      });
      if (response.status === 401) {
        window.location.replace("/auth/sign-in");
        return;
      }
      if (!response.ok) throw new Error("Checkout unavailable");
      const { checkoutUrl } = await response.json();
      const url = new URL(checkoutUrl);
      if (url.protocol !== "https:" && url.origin !== window.location.origin) {
        throw new Error("Invalid checkout link");
      }
      window.location.replace(url.href);
    } catch {
      setIsRedirecting(false);
      toast.error("Couldn’t open Xendit. Check your payment status before retrying.");
      router.refresh();
    }
  };

  if (!payment) {
    return (
      <Card>
        <CardContent className="space-y-3">
          <p role="alert">
            Payment details are unavailable. Refresh or contact the registrar.
          </p>
          <Button variant="outline" {...refreshProps}>
            {refreshLabel}
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (payment.status === "Paid" && flow.checkout !== "UNKNOWN") {
    return (
      <Card>
        <CardHeader className="border-b border-border/70 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-full bg-sidebar-primary/10 text-sidebar-primary">
              <CheckCircle2 className="size-4" />
            </span>
            <CardTitle as="h2">Payment confirmed</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-5 pt-2">
          <p className="text-sm text-muted-foreground">
            <span className="font-semibold tabular-nums text-foreground">
              ₱{payment.amount.toLocaleString()}
            </span>{" "}
            paid
            {payment.channel ? ` via ${labelFor(payment.channel)}` : ""}
            {payment.paidAt ? ` on ${formatDateOnly(payment.paidAt)}` : ""}.
          </p>
          <div className="flex justify-end">
            <Button
              className="min-h-11 w-full sm:min-h-10 sm:w-auto"
              onClick={onContinue}
            >
              Continue to appointment
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const handleEndCheckout = () => {
    if (busy) return;
    startTransition(async () => {
      try {
        const state = await endCheckout(flow.request.id, payment.currentAttemptId);
        const notice = endCheckoutNotice(state);
        if (notice) toast.warning(notice);
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not end checkout.",
        );
      }
      // Always re-read the reconciled state: only NONE/INACTIVE unlocks
      // edits, method changes and cancellation.
      router.refresh();
    });
  };

  if (flow.checkout === "ACTIVE" || flow.checkout === "STARTING") {
    return (
      <Card>
        <CardHeader className="border-b border-border/70 pb-4">
          <CardTitle as="h2">Checkout in progress</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 pt-2">
          <p className="text-sm text-muted-foreground">
            You have an online checkout in progress for{" "}
            <span className="font-semibold tabular-nums text-foreground">
              ₱{payment.amount.toLocaleString()}
            </span>
            . Resume it, or end it first if you want to change your payment
            method or documents.
          </p>
          <form
            method="post"
            action="/api/payments/checkout"
            onSubmit={openCheckout}
            className="flex flex-col-reverse gap-3 border-t border-border/70 pt-4 @min-[32rem]/flow:flex-row @min-[32rem]/flow:items-center @min-[32rem]/flow:justify-between"
          >
            <input type="hidden" name="paymentId" value={payment.id} />
            <input type="hidden" name="requestId" value={flow.request.id} />
            <input type="hidden" name="resumeAttemptId" value={payment.currentAttemptId ?? ""} />
            <input type="hidden" name="channel" value={payment.channel ?? ""} />
            <input type="hidden" name="revision" value={flow.revision} />
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 w-full sm:min-h-10 sm:w-auto"
                  disabled={busy}
                >
                  End checkout
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    End this online checkout?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {endCheckoutMessage(flow)}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="flex-col-reverse sm:flex-col-reverse sm:justify-center">
                  <AlertDialogCancel className="w-full whitespace-normal">
                    Keep checkout
                  </AlertDialogCancel>
                  <AlertDialogAction
                    className="w-full whitespace-normal"
                    onClick={handleEndCheckout}
                    disabled={busy}
                  >
                    End checkout
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            <Button
              className="min-h-11 w-full sm:min-h-10 sm:w-auto"
              type="submit"
              disabled={busy}
            >
              {isRedirecting && (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              )}
              {isRedirecting ? "Redirecting to Xendit…" : "Resume checkout"}
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  }

  if (flow.checkout === "UNKNOWN" || flow.checkout === "COMPLETED") {
    return (
      <Card>
        <CardHeader className="border-b border-border/70 pb-4">
          <CardTitle as="h2">
            {flow.checkout === "UNKNOWN"
              ? "Payment needs verification"
              : "Payment verification in progress"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-2">
          <p className="text-sm text-muted-foreground">
            {flow.checkout === "UNKNOWN"
              ? `Please don't pay again. Contact the registrar with request number ${flow.request.referenceNumber} to verify your payment.`
              : "Do not pay again. We’re verifying your online payment. " +
                "Refresh the status in a moment. You can’t edit documents during verification."}
          </p>
          {(flow.canVerifyCheckout || flow.checkout === "COMPLETED") && (
            <div className="flex justify-end border-t border-border/70 pt-4">
              <Button
                className="min-h-11 w-full sm:min-h-10 sm:w-auto"
                {...refreshProps}
              >
                <RefreshCw className="size-3.5" />
                {refreshLabel}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  const eligible = selected && availableChannel(payment.amount, selected);

  const handleCash = () => {
    if (selected !== "CASH" || busy) return;

    startTransition(async () => {
      try {
        await selectCashPayment(payment.id, flow.revision);
        onContinue();
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not start checkout.",
        );
      }
    });
  };

  return (
    <Card>
      <CardHeader className="border-b border-border/70 pb-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle as="h2">How would you like to pay?</CardTitle>
          <p className="text-sm text-muted-foreground">
            Amount due:{" "}
            <span className="text-base font-semibold tabular-nums text-foreground">
              ₱{payment.amount.toLocaleString()}
            </span>
          </p>
        </div>
      </CardHeader>
      <CardContent className="space-y-5 pt-2">
        {checkoutFailed && (
          <Alert variant="destructive">
            <AlertDescription>
              We couldn’t open Xendit. Refresh your payment status before trying
              again.
            </AlertDescription>
          </Alert>
        )}
        {flow.checkout === "INACTIVE" && (
          <Alert>
            <AlertDescription>{inactiveCheckoutMessage(flow)}</AlertDescription>
          </Alert>
        )}
        {payment.status === "Failed" && payment.failureReason && (
          <Alert variant="destructive">
            <AlertDescription>{payment.failureReason}</AlertDescription>
          </Alert>
        )}

        <fieldset className="min-w-0" disabled={busy}>
          <PaymentChoices
            amount={payment.amount}
            value={selected}
            onChange={setSelected}
          />
        </fieldset>
        <p id="payment-guidance" role="status" className="text-sm text-muted-foreground">
          {paymentGuidance(payment.amount, selected)}
          {selected === "CASH" && " Payment stays pending until staff confirm it."}
        </p>
        <form
          method="post"
          action="/api/payments/checkout"
          onSubmit={(event) => {
            if (!eligible || busy || selected === "CASH") {
              event.preventDefault();
              return;
            }
            void openCheckout(event);
          }}
          className="flex flex-col-reverse gap-3 border-t border-border/70 pt-4 @min-[32rem]/flow:flex-row @min-[32rem]/flow:items-center @min-[32rem]/flow:justify-between"
        >
          <input type="hidden" name="paymentId" value={payment.id} />
          <input type="hidden" name="requestId" value={flow.request.id} />
          <input type="hidden" name="channel" value={selected ?? ""} />
          <input type="hidden" name="revision" value={flow.revision} />
          <button
            type="button"
            className="inline-flex min-h-11 items-center justify-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
            disabled={submitting}
            {...refreshProps}
          >
            <RefreshCw className="size-3.5" />
            {refreshLabel}
          </button>

          <Button
            className="min-h-11 w-full sm:min-h-10 sm:w-auto"
            type={selected === "CASH" ? "button" : "submit"}
            onClick={selected === "CASH" ? handleCash : undefined}
            disabled={!eligible || busy}
            aria-describedby="payment-guidance"
            aria-live="polite"
          >
            {submitting && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {isRedirecting
              ? "Redirecting to Xendit…"
              : isPending
                ? "Saving your choice…"
                : selected === "CASH"
                  ? "Confirm cash at pickup"
                  : selected === "QRPH"
                    ? "Show QR code"
                    : selected
                      ? `Continue to ${labelFor(selected)}`
                      : "Select a payment method"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
