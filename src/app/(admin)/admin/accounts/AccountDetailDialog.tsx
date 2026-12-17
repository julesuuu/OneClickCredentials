"use client";

import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { accountQueryKeys } from "@/lib/account-query-keys";
import type { AccountActor } from "@/lib/account-permissions";
import { AccountActions } from "./AccountActions";
import { AccountSummary } from "./AccountSummary";
import { getAccountDetail } from "./actions";
import { deriveAccountType } from "./account-types";
import type { AccountType } from "./account-types";

const typeBadgeVariants: Record<AccountType, "secondary" | "outline"> = {
  Admin: "outline",
  Superadmin: "secondary",
  Student: "outline",
  "Regular user": "outline",
  Unknown: "outline",
};

export function AccountDetailDialog({
  id,
  onClose,
  viewer,
}: {
  id: string;
  onClose: () => void;
  viewer: AccountActor;
}) {
  const detail = useQuery({
    queryKey: accountQueryKeys.detail(viewer, id),
    queryFn: () => getAccountDetail(id),
  });
  const account = detail.data;

  const displayName = account?.studentProfile?.fullName ?? account?.name;
  const description = account
    ? account.email
    : detail.isLoading
      ? "Loading account details…"
      : "Account details";

  const accountType = account
    ? deriveAccountType(account.role, Boolean(account.studentProfile))
    : null;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent layout="wide-form" className="wrap-anywhere">
        <DialogHeader className="border-b pb-4 pr-10">
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle className="text-lg">
              {account ? displayName : "Account details"}
            </DialogTitle>
            {accountType && (
              <Badge variant={typeBadgeVariants[accountType]}>
                {accountType}
              </Badge>
            )}
            {account?.isBanned && <Badge variant="destructive">Banned</Badge>}
          </div>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {detail.isError ? (
          <div className="space-y-3">
            <p className="font-medium">Could not load this account.</p>
            <Button variant="outline" onClick={() => detail.refetch()}>
              Retry
            </Button>
          </div>
        ) : detail.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-4 w-56" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : !account ? (
          <div className="space-y-3">
            <p className="font-medium">Account not found.</p>
            <p className="text-sm text-muted-foreground">
              It may have been removed. Close this window and refresh the list.
            </p>
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <AccountSummary account={account} viewer={viewer} />

            <div className="space-y-6 border-t pt-4 max-md:[&_button]:max-w-full max-md:[&_button]:whitespace-normal md:border-l md:border-t-0 md:pt-0 md:pl-6">
              {account.isBanned && (
                <section>
                  <h3 className="font-semibold">Status</h3>
                  <p className="mt-2 text-sm">
                    {account.banReason?.trim()
                      ? account.banReason
                      : "No reason given."}
                  </p>
                  <p className="mt-1 font-mono text-sm tabular-nums text-muted-foreground">
                    {account.banExpires
                      ? `Until ${format(
                          new Date(account.banExpires),
                          "MMM d, yyyy",
                        )}`
                      : "No expiry."}
                  </p>
                </section>
              )}

              <AccountActions
                account={account}
                onClose={onClose}
                viewer={viewer}
              />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
