"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function ImpersonationBar() {
  const client = useQueryClient();
  const { data } = authClient.useSession();
  const impersonatedBy = (
    data?.session as { impersonatedBy?: string | null } | undefined
  )?.impersonatedBy;
  const userRole = (data?.user as { role?: string } | undefined)?.role;
  const isAdminTarget = userRole === "admin";
  const [isStopping, setIsStopping] = useState(false);
  const announcedRef = useRef(false);

  useEffect(() => {
    if (!impersonatedBy || announcedRef.current) return;
    announcedRef.current = true;
    try {
      if (sessionStorage.getItem("impersonation-arrival")) {
        sessionStorage.removeItem("impersonation-arrival");
        toast.success(
          isAdminTarget
            ? "You are now viewing as this admin. Use Stop impersonating to return to your superadmin account."
            : "You are now viewing as this student. Use Stop impersonating to return to your staff account.",
        );
      }
    } catch {
      // storage unavailable — the persistent bar still identifies the mode
    }
  }, [impersonatedBy, isAdminTarget]);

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
      // Clear account caches before the identity transition, then route
      // through / so the restored staff role resolves its own home fresh
      // (admins and impersonated admins to /admin, superadmins to
      // /superadmin/accounts).
      for (const queryKey of [
        ["admin-accounts"],
        ["admin-account"],
        ["admin-lookup"],
      ]) {
        client.removeQueries({ queryKey });
      }
      window.location.href = "/";
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not stop impersonating.",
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
          Viewing as {isAdminTarget ? "admin" : "student"}{" "}
          <span className="font-medium">{user?.email}</span>
          {user?.name && user.name !== user?.email ? ` (${user.name})` : ""}
        </p>
        <Button
          className="min-h-11 sm:h-8"
          disabled={isStopping}
          onClick={handleStopImpersonating}
        >
          {isStopping ? "Stopping…" : "Stop impersonating"}
        </Button>
      </div>
    </div>
  );
}
