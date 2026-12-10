"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function ImpersonationBar() {
  const { data } = authClient.useSession();
  const impersonatedBy = (
    data?.session as { impersonatedBy?: string | null } | undefined
  )?.impersonatedBy;
  const [isStopping, setIsStopping] = useState(false);

  if (!impersonatedBy) {
    return null;
  }

  const user = data?.user;

  const handleStopImpersonating = async () => {
    setIsStopping(true);
    try {
      const { error } = await authClient.admin.stopImpersonating();
      if (error) {
        toast.error(error.message ?? "Could not stop impersonating.");
        setIsStopping(false);
        return;
      }
      window.location.href = "/admin";
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not stop impersonating."
      );
      setIsStopping(false);
    }
  };

  return (
    <div
      role="region"
      aria-label="Impersonation"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
    >
      <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-full bg-background px-4 py-2 text-foreground shadow-lg ring-1 ring-border">
        <p className="text-sm">
          Viewing as{" "}
          <span className="font-medium">{user?.name}</span> ({user?.email})
        </p>
        <Button
          size="sm"
          disabled={isStopping}
          onClick={handleStopImpersonating}
        >
          {isStopping ? "Stopping…" : "Stop impersonating"}
        </Button>
      </div>
    </div>
  );
}
