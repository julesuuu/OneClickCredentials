"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function RefreshPaymentStatus() {
  const router = useRouter();

  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-11 sm:min-h-10"
      onClick={() => router.refresh()}
    >
      Check payment status
    </Button>
  );
}
