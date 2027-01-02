"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";

export function RefreshPaymentStatus() {
  const router = useRouter();
  const [checking, startCheck] = useTransition();

  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-11 sm:min-h-10"
      aria-live="polite"
      aria-disabled={checking}
      onClick={() => {
        if (!checking) startCheck(() => router.refresh());
      }}
    >
      {checking ? "Checking…" : "Check payment status"}
    </Button>
  );
}
