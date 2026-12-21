"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Banknote,
  CheckCircle2,
  Loader2,
  QrCode,
  RefreshCw,
  Smartphone,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { formatDateOnly } from "@/lib/appointment-rules";
import { selectCashPayment } from "../flow-actions";
import type { RequestFlowData } from "./flow-types";

type Channel = "GCASH" | "PAYMAYA" | "QRPH" | "CASH";

const CHANNELS: {
  id: Channel;
  label: string;
  description: string;
  icon: typeof Wallet;
}[] = [
  {
    id: "GCASH",
    label: "GCash",
    description: "Pay with your GCash wallet",
    icon: Smartphone,
  },
  {
    id: "PAYMAYA",
    label: "Maya",
    description: "Pay with your Maya wallet",
    icon: Wallet,
  },
  {
    id: "QRPH",
    label: "QR Ph",
    description: "Scan with any PH bank app",
    icon: QrCode,
  },
  {
    id: "CASH",
    label: "Cash at pickup",
    description: "Pay the cashier when you collect",
    icon: Banknote,
  },
];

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

  useEffect(() => {
    // Back from hosted checkout can restore the disabled form from memory.
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) setIsRedirecting(false);
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  if (!payment) {
    return (
      <Card>
        <CardContent className="space-y-3">
          <p role="alert">
            Payment details are unavailable. Refresh or contact the registrar.
          </p>
          <Button variant="outline" onClick={() => router.refresh()}>
            Refresh status
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (payment.status === "Paid") {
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

  const visibleChannels = CHANNELS.filter(
    (channel) => channel.id !== "QRPH" || payment.amount <= 50_000,
  );

  const busy = isPending || isRedirecting;
  const handleCash = () => {
    if (selected !== "CASH" || busy) return;

    startTransition(async () => {
      try {
        await selectCashPayment(payment.id);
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
              We couldn’t open Xendit. Refresh your payment status before trying again.
            </AlertDescription>
          </Alert>
        )}
        {payment.status === "Failed" && payment.failureReason && (
          <Alert variant="destructive">
            <AlertDescription>{payment.failureReason}</AlertDescription>
          </Alert>
        )}

        <div
          role="group"
          aria-label="Payment methods"
          className="grid gap-3 sm:grid-cols-2"
        >
          {visibleChannels.map((channel) => {
            const Icon = channel.icon;
            const isActive = selected === channel.id;

            return (
              <button
                key={channel.id}
                type="button"
                aria-pressed={isActive}
                disabled={busy}
                onClick={() => setSelected(channel.id)}
                className={cn(
                  "flex items-start gap-3 rounded-lg border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                  isActive
                    ? "border-sidebar-primary bg-sidebar-primary/5 ring-1 ring-sidebar-primary"
                    : "border-border hover:border-input hover:bg-secondary",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md border",
                    isActive
                      ? "border-sidebar-primary/20 bg-sidebar-primary/10 text-sidebar-primary"
                      : "border-border/70 bg-muted/50 text-muted-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-sm font-semibold">
                    {channel.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {channel.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <form
          method="post"
          action="/api/payments/checkout"
          onSubmit={(event) => {
            if (!selected || busy || selected === "CASH") {
              event.preventDefault();
              return;
            }
            setIsRedirecting(true);
          }}
          className="flex flex-col-reverse gap-3 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <input type="hidden" name="paymentId" value={payment.id} />
          <input type="hidden" name="requestId" value={flow.request.id} />
          <input type="hidden" name="channel" value={selected ?? ""} />
          <button
            type="button"
            className="inline-flex min-h-11 items-center justify-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
            disabled={busy}
            onClick={() => router.refresh()}
          >
            <RefreshCw className="size-3.5" />
            Refresh status
          </button>

          <Button
            className="min-h-11 w-full sm:min-h-10 sm:w-auto"
            type={selected === "CASH" ? "button" : "submit"}
            onClick={selected === "CASH" ? handleCash : undefined}
            disabled={!selected || busy}
            aria-live="polite"
          >
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {isRedirecting
              ? "Redirecting to Xendit…"
              : isPending
                ? "Saving your choice…"
                : selected === "CASH"
                  ? "Pay in cash at pickup"
                  : selected === "QRPH"
                    ? "Show QR code"
                    : selected
                      ? `Continue to ${labelFor(selected)}`
                      : "Select a payment method"}
          </Button>
        </form>

        <p className="text-xs leading-relaxed text-muted-foreground">
          Online payments are processed by Xendit. Cash is paid at the cashier
          on pickup; the payment stays pending until staff confirm it.
        </p>
      </CardContent>
    </Card>
  );
}

function labelFor(channel: string) {
  return CHANNELS.find((entry) => entry.id === channel)?.label ?? channel;
}
