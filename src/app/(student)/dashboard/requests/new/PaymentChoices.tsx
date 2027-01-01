"use client";

import { Banknote, QrCode, Smartphone, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Confirmation } from "../actions";

type Channel = Confirmation["channel"];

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

export function labelFor(channel: string) {
  return CHANNELS.find((entry) => entry.id === channel)?.label ?? channel;
}

export function availableChannel(amount: number, channel: Channel) {
  return (
    channel === "CASH" ||
    (amount > 0 && amount <= (channel === "QRPH" ? 50_000 : 100_000))
  );
}

export function paymentGuidance(amount: number, channel: Channel | null) {
  if (channel === 'CASH') {
    return 'You won’t be able to change these documents. Pay at the cashier when you collect them.';
  }
  const onlineAvailable = CHANNELS.some(
    ({ id }) => id !== 'CASH' && availableChannel(amount, id),
  );
  return onlineAvailable
    ? 'Online payments are processed by Xendit.'
    : 'Only cash at pickup is available for this total.';
}

export function PaymentChoices({
  amount,
  value,
  onChange,
}: {
  amount: number;
  value: Confirmation["channel"] | null;
  onChange: (channel: Confirmation["channel"]) => void;
}) {
  const visibleChannels = CHANNELS.filter(({ id }) =>
    availableChannel(amount, id),
  );
  return (
    <div
      role="group"
      aria-label="Payment methods"
      className="@container/payment grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-3"
    >
      {visibleChannels.map((channel) => {
        const Icon = channel.icon;
        const isActive = value === channel.id;

        return (
          <button
            key={channel.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(channel.id)}
            className={cn(
              "flex min-w-0 items-start gap-3 rounded-lg border p-4 text-left wrap-anywhere transition-colors focus-visible:outline-2 focus-visible:outline-ring",
              "@max-[14rem]/payment:flex-col @max-[14rem]/payment:p-2",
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
  );
}
