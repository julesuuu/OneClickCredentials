"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Banknote, Loader2, QrCode, Smartphone, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { startOnlinePayment } from "@/app/(student)/dashboard/payments/actions";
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
  onContinue,
}: {
  flow: RequestFlowData;
  onContinue: () => void;
}) {
  const router = useRouter();
  const payment = flow.payment;
  const [selected, setSelected] = useState<Channel | null>(
    (payment?.channel as Channel | null) ?? null,
  );
  const [isPending, startTransition] = useTransition();

  if (!payment) return null;

  if (payment.status === "Paid") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Payment confirmed</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            ₱{payment.amount.toLocaleString()} paid
            {payment.channel ? ` via ${labelFor(payment.channel)}` : ""}
            {payment.paidAt ? ` on ${payment.paidAt}` : ""}.
          </p>
          <Button className="mx-auto flex w-fit" onClick={onContinue}>
            Continue to appointment
          </Button>
        </CardContent>
      </Card>
    );
  }

  const visibleChannels = CHANNELS.filter(
    (channel) => channel.id !== "QRPH" || payment.amount <= 50_000,
  );

  const handleContinue = () => {
    if (!selected) return;

    startTransition(async () => {
      try {
        if (selected === "CASH") {
          await selectCashPayment(payment.id);
          onContinue();
          return;
        }

        const { checkoutUrl } = await startOnlinePayment(payment.id, selected);
        window.location.assign(checkoutUrl);
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not start checkout.",
        );
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>How would you like to pay?</CardTitle>
        <p className="text-sm text-muted-foreground">
          Amount due:{" "}
          <span className="font-semibold">
            ₱{payment.amount.toLocaleString()}
          </span>
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {payment.status === "Failed" && payment.failureReason && (
          <Alert variant="destructive">
            <AlertDescription>{payment.failureReason}</AlertDescription>
          </Alert>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {visibleChannels.map((channel) => {
            const Icon = channel.icon;
            const isActive = selected === channel.id;

            return (
              <button
                key={channel.id}
                type="button"
                aria-pressed={isActive}
                disabled={isPending}
                onClick={() => setSelected(channel.id)}
                className={cn(
                  "flex items-start gap-3 rounded-lg border p-4 text-left transition",
                  isActive
                    ? "border-primary ring-2 ring-primary/30"
                    : "hover:border-muted-foreground/40",
                )}
              >
                <Icon className="mt-0.5 h-5 w-5" />
                <span>
                  <span className="block font-medium">{channel.label}</span>
                  <span className="block text-xs text-muted-foreground">
                    {channel.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <Button
          className="mx-auto flex w-fit"
          onClick={handleContinue}
          disabled={!selected || isPending}
        >
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {selected === "CASH"
            ? "Pay in cash at pickup"
            : selected === "QRPH"
              ? "Show QR code"
              : selected
                ? `Continue to ${labelFor(selected)}`
                : "Select a payment method"}
        </Button>

        <p className="text-xs text-muted-foreground">
          Online payments are processed by Xendit. Cash is paid at the cashier
          on pickup; the payment stays pending until staff confirm it.
        </p>
        <button
          type="button"
          className="text-xs underline"
          onClick={() => router.refresh()}
        >
          Refresh status
        </button>
      </CardContent>
    </Card>
  );
}

function labelFor(channel: string) {
  return CHANNELS.find((entry) => entry.id === channel)?.label ?? channel;
}
