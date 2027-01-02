"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { Button } from "@/components/ui/button";

export function RefreshPaymentStatus({ confirming }: { confirming: boolean }) {
  const router = useRouter();
  const [checking, startCheck] = useTransition();
  const requested = useRef(false);

  useEffect(() => {
    if (checking || !requested.current) return;
    requested.current = false;
    // Only recover focus lost when the check button disappears.
    if (!confirming && document.activeElement === document.body) {
      document.getElementById("payment-result")?.focus();
    }
  }, [checking, confirming]);

  if (!confirming) return null;

  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-11 sm:min-h-10"
      aria-live="polite"
      aria-disabled={checking}
      onClick={() => {
        if (checking) return;
        requested.current = true;
        startCheck(() => router.refresh());
      }}
    >
      {checking ? "Checking…" : "Check payment status"}
    </Button>
  );
}
