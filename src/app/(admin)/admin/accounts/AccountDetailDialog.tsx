"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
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
import { formatEnumValue } from "@/lib/utils";
import { AccountActions } from "./AccountActions";
import { getAccountDetail } from "./actions";
import { deriveAccountRoleLabel } from "./account-types";

export function AccountDetailDialog({
  id,
  onClose,
}: {
  id: string;
  onClose: () => void;
}) {
  const detail = useQuery({
    queryKey: ["admin-account", id],
    queryFn: () => getAccountDetail(id),
  });
  const account = detail.data;
  // Carry the Accounts list state (filters + this account) to Requests so
  // closing a request opened from here returns to this dialog (new F6).
  const accountContext = useSearchParams().toString();

  const description = account
    ? account.email
    : detail.isLoading
      ? "Loading account details…"
      : "Account details";

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="flex max-h-[calc(100dvh-3rem)] w-[min(56rem,calc(100vw-3rem))] max-w-4xl flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
        <DialogHeader className="shrink-0 border-b px-6 py-4 pr-14">
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle className="text-lg">
              {account ? account.name : "Account details"}
            </DialogTitle>
            {account && (
              <>
                <Badge
                  variant={account.role === "admin" ? "secondary" : "outline"}
                >
                  {deriveAccountRoleLabel(account.role)}
                </Badge>
                {account.studentProfile && (
                  <Badge variant="secondary">Student profile</Badge>
                )}
              </>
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
          <div className="grid min-h-0 flex-1 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <div className="min-h-0 space-y-6 overflow-y-auto px-6 py-5">
              <section>
                <h3 className="font-semibold">Account</h3>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
                  <div>
                    <dt className="text-muted-foreground">Email</dt>
                    <dd className="font-medium break-all">{account.email}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Email verified</dt>
                    <dd>
                      {account.emailVerified ? "Verified" : "Not verified"}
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
                    <dd>{account.twoFactorEnabled ? "On" : "Off"}</dd>
                  </div>
                </dl>
              </section>

              <section>
                <h3 className="font-semibold">Student profile</h3>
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
                            variant={
                              account.studentProfile.isProfileComplete
                                ? "secondary"
                                : "outline"
                            }
                          >
                            {account.studentProfile.isProfileComplete
                              ? "Complete"
                              : "Incomplete"}
                          </Badge>
                          {!account.studentProfile.isProfileComplete &&
                            account.missingProfileFields.length > 0 && (
                              <p className="mt-2 text-sm">
                                Still needed:{" "}
                                {account.missingProfileFields.join(", ")}. Ask
                                the student to complete these in onboarding.
                              </p>
                            )}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-5">
                      <h4 className="text-sm font-medium text-muted-foreground">
                        Requests
                      </h4>
                      {account.requests.length > 0 ? (
                        <ul className="mt-2 space-y-1 text-sm">
                          {account.requests.slice(0, 10).map((request) => (
                            <li key={request.id}>
                              <Link
                                className="underline"
                                href={`/admin/requests?${new URLSearchParams({
                                  request: request.id,
                                  schedule: accountContext,
                                })}`}
                              >
                                {request.referenceNumber} · {request.status}
                              </Link>
                            </li>
                          ))}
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

            <div className="min-h-0 space-y-6 overflow-y-auto border-t bg-muted/20 px-6 py-5 md:border-l md:border-t-0">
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

              <AccountActions account={account} onClose={onClose} />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
