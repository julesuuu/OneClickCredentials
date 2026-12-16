"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { BadgeCheck } from "lucide-react";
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
import { formatEnumValue } from "@/lib/utils";
import { accountQueryKeys } from "@/lib/account-query-keys";
import type { AccountActor } from "@/lib/account-permissions";
import { StatusBadge } from "../status-badge";
import { AccountActions } from "./AccountActions";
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
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[min(56rem,calc(100vw-2rem))] max-w-4xl gap-0 overflow-y-auto overscroll-contain p-0 wrap-anywhere sm:max-w-4xl md:flex md:max-h-[calc(100dvh-3rem)] md:flex-col md:overflow-hidden">
        <DialogHeader className="shrink-0 border-b px-6 py-4 pr-14">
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
          <div className="flex-1 space-y-3 p-6">
            <p className="font-medium">Could not load this account.</p>
            <Button variant="outline" onClick={() => detail.refetch()}>
              Retry
            </Button>
          </div>
        ) : detail.isLoading ? (
          <div className="flex-1 space-y-3 p-6">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-4 w-56" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : !account ? (
          <div className="flex-1 space-y-3 p-6">
            <p className="font-medium">Account not found.</p>
            <p className="text-sm text-muted-foreground">
              It may have been removed. Close this window and refresh the list.
            </p>
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        ) : (
          <div className="min-w-0 md:grid md:min-h-0 md:flex-1 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <div className="space-y-6 px-4 py-5 md:min-h-0 md:overflow-y-auto md:px-6">
              <section>
                <h3 className="text-sm font-medium text-muted-foreground">
                  Account
                </h3>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
                  <div>
                    <dt className="text-muted-foreground">Email verified</dt>
                    <dd>
                      {account.emailVerified ? (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                          <BadgeCheck className="size-4" aria-hidden />
                          Verified
                        </span>
                      ) : (
                        "Not verified"
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Joined</dt>
                    <dd className="font-mono tabular-nums">
                      {format(new Date(account.createdAt), "MMM d, yyyy")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">
                      Two-factor authentication
                    </dt>
                    <dd
                      className={
                        account.twoFactorEnabled
                          ? "font-medium text-emerald-700 dark:text-emerald-400"
                          : "text-muted-foreground"
                      }
                    >
                      {account.twoFactorEnabled ? "On" : "Off"}
                    </dd>
                  </div>
                </dl>
              </section>

              <section>
                <h3 className="text-sm font-medium text-muted-foreground">
                  Student profile
                </h3>
                {account.studentProfile ? (
                  <>
                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
                      <div>
                        <dt className="text-muted-foreground">Full name</dt>
                        <dd className="font-medium">
                          {account.studentProfile.fullName}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">
                          Student number
                        </dt>
                        <dd className="font-mono tabular-nums">
                          {account.studentProfile.studentNumber}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Course</dt>
                        <dd>{account.studentProfile.course}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Year level</dt>
                        <dd>
                          {formatEnumValue(account.studentProfile.yearLevel)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Profile</dt>
                        <dd className="mt-1">
                          <Badge
                            variant="outline"
                            className={
                              account.studentProfile.isProfileComplete
                                ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                : "border-destructive/40 text-destructive"
                            }
                          >
                            {account.studentProfile.isProfileComplete
                              ? "Complete"
                              : "Incomplete"}
                          </Badge>
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-5">
                      <h4 className="text-sm font-medium text-muted-foreground">
                        Requests
                      </h4>
                      {account.requests.length > 0 ? (
                        <ul className="mt-2 space-y-1 text-sm">
                          {account.requests.slice(0, 10).map((request) =>
                            // Superadmins get account-support details only:
                            // registrar request records stay link-free for them.
                            viewer.role === "superadmin" ? (
                              <li
                                key={request.id}
                                className="flex min-h-11 flex-wrap items-center gap-2 py-1"
                              >
                                <span className="font-mono tabular-nums">
                                  {request.referenceNumber}
                                </span>
                                <StatusBadge status={request.status} />
                              </li>
                            ) : (
                              <li key={request.id}>
                                <Link
                                  className="flex min-h-11 flex-wrap items-center gap-2 py-1"
                                  href={`/admin/requests?request=${request.id}`}
                                >
                                  <span className="font-mono tabular-nums underline">
                                    {request.referenceNumber}
                                  </span>
                                  <StatusBadge status={request.status} />
                                </Link>
                              </li>
                            ),
                          )}
                        </ul>
                      ) : (
                        <p className="mt-2 text-sm text-muted-foreground">
                          No requests yet.
                        </p>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">
                    No student profile yet.
                  </p>
                )}
              </section>
            </div>

            <div className="space-y-6 border-t bg-muted/20 px-4 py-5 max-md:[&_button]:max-w-full max-md:[&_button]:whitespace-normal md:min-h-0 md:overflow-y-auto md:border-l md:border-t-0 md:px-6">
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
