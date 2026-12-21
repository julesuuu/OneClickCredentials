"use client";

import Link from "next/link";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { AccountActor } from "@/lib/account-permissions";
import { AccountSummary } from "../accounts/AccountSummary";
import { deriveAccountType, type AccountDetail } from "../accounts/account-types";

export function LookupAccountTab({
  account,
  viewer,
  isLoading,
  isError,
  onRetry,
}: {
  account: AccountDetail | null | undefined;
  viewer: AccountActor;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  if (isError) {
    return (
      <div className="space-y-3">
        <p className="font-medium">Could not load this account.</p>
        <Button variant="outline" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  }
  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-4 w-56" />
      </div>
    );
  }
  if (!account) {
    return (
      <p className="text-sm text-muted-foreground">
        Account details are not available for this user.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {account.email} · {deriveAccountType(account.role, Boolean(account.studentProfile))}
          {account.isBanned && " · Banned"}
        </p>
        <Button asChild className="md:min-h-8">
          <Link
            href={`/admin/accounts?account=${encodeURIComponent(account.id)}`}
          >
            Open account
          </Link>
        </Button>
      </div>
      <AccountSummary account={account} viewer={viewer} />
      {account.isBanned && (
        <section className="border-t pt-4">
          <h3 className="font-semibold">Status</h3>
          <p className="mt-2 text-sm">
            {account.banReason?.trim() ? account.banReason : "No reason given."}
          </p>
          <p className="mt-1 font-mono text-sm text-muted-foreground tabular-nums">
            {account.banExpires
              ? `Until ${format(new Date(account.banExpires), "MMM d, yyyy")}`
              : "No expiry."}
          </p>
        </section>
      )}
    </div>
  );
}
