"use client";

import Link from "next/link";
import { useState } from "react";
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
import { StatusBadge } from "../status-badge";
import { AccountActions } from "./AccountActions";
import { getAccountDetail } from "./actions";
import { deriveAccountRoleLabel } from "./account-types";

function CopyTextButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="ghost"
      aria-label={label}
      className="min-h-11 px-2 text-xs sm:h-8"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}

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
  const searchParams = useSearchParams();
  const accountContext = searchParams.toString();
  const legacyType = searchParams.get("type");
  const roleParam = searchParams.get("role");
  const currentRoleFilter =
    roleParam === "admin" || roleParam === "regular"
      ? roleParam
      : legacyType === "admin"
        ? "admin"
        : legacyType === "student" || legacyType === "regular"
          ? "regular"
          : "all";
  const exitViewAfterRoleChange = account
    ? account.role === "admin"
      ? currentRoleFilter === "admin"
      : currentRoleFilter === "regular"
    : false;

  const displayName = account?.studentProfile?.fullName ?? account?.name;
  const description = account
    ? account.studentProfile && account.studentProfile.fullName !== account.name
      ? `${account.name} · ${account.email}`
      : account.email
    : detail.isLoading
      ? "Loading account details…"
      : "Account details";

  const onboarding = account?.onboardingProfile;
  const onboardingFields = onboarding
    ? [
        { label: "First name", value: onboarding.firstName?.trim() ?? "" },
        { label: "Middle name", value: onboarding.middleName?.trim() ?? "" },
        { label: "Last name", value: onboarding.lastName?.trim() ?? "" },
        {
          label: "Citizenship",
          value: onboarding.citizenship?.trim() ?? "",
        },
        {
          label: "Civil status",
          value: onboarding.civilStatus
            ? formatEnumValue(onboarding.civilStatus)
            : "",
        },
        { label: "Address", value: onboarding.address?.trim() ?? "" },
        {
          label: "Contact email",
          value: onboarding.contactEmail?.trim() ?? "",
          copy: true,
        },
        {
          label: "Gender",
          value: onboarding.gender ? formatEnumValue(onboarding.gender) : "",
        },
        {
          label: "Birth date",
          value: onboarding.birthDate
            ? format(new Date(onboarding.birthDate), "MMM d, yyyy")
            : "",
        },
        {
          label: "Phone number",
          value: onboarding.phoneNumber?.trim() ?? "",
          copy: true,
        },
      ]
    : [];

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
              {account ? displayName : "Account details"}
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
            {account && !account.isBanned && (
              <Badge variant="secondary">Active</Badge>
            )}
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
          <div className="min-h-0 flex-1 overflow-y-auto md:grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:overflow-hidden">
            <div className="space-y-6 px-6 py-5 md:min-h-0 md:overflow-y-auto">
              <section>
                <h3 className="font-semibold">Account</h3>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
                  <div>
                    <dt className="text-muted-foreground">Email</dt>
                    <dd className="flex flex-wrap items-center gap-1 font-medium break-all">
                      {account.email}
                      <CopyTextButton
                        value={account.email}
                        label="Copy email"
                      />
                    </dd>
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
                  <div>
                    <dt className="text-muted-foreground">Account ID</dt>
                    <dd className="flex flex-wrap items-center gap-1">
                      <span className="font-mono text-xs break-all tabular-nums">
                        {account.id}
                      </span>
                      <CopyTextButton
                        value={account.id}
                        label="Copy account ID"
                      />
                    </dd>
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
                        <dd className="flex flex-wrap items-center gap-1">
                          <span className="font-mono tabular-nums">
                            {account.studentProfile.studentNumber}
                          </span>
                          <CopyTextButton
                            value={account.studentProfile.studentNumber}
                            label="Copy student number"
                          />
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
                              <div className="mt-2 text-sm">
                                <p>Still needed:</p>
                                <ul className="mt-1 list-disc pl-5">
                                  {account.missingProfileFields.map((field) => (
                                    <li key={field}>{field}</li>
                                  ))}
                                </ul>
                                <p className="mt-1">
                                  Ask the student to complete these in
                                  onboarding.
                                </p>
                              </div>
                            )}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-5">
                      <h4 className="text-sm font-medium text-muted-foreground">
                        Onboarding details
                      </h4>
                      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
                        {onboardingFields.map((field) => (
                          <div key={field.label}>
                            <dt className="text-muted-foreground">
                              {field.label}
                            </dt>
                            <dd
                              className={
                                field.value
                                  ? "mt-1 flex flex-wrap items-center gap-1"
                                  : "mt-1 font-medium text-destructive"
                              }
                            >
                              {field.value || "Missing"}
                              {field.value && "copy" in field && field.copy && (
                                <CopyTextButton
                                  value={field.value}
                                  label={`Copy ${field.label.toLowerCase()}`}
                                />
                              )}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">
                    No student profile yet.
                  </p>
                )}
              </section>

              <section>
                <h3 className="font-semibold">
                  Requests (
                  {account.deletionImpact?.requestCount ??
                    account.requests.length}
                  )
                </h3>
                {account.requests.length > 0 ? (
                  <>
                    <ul className="mt-2 space-y-1 text-sm">
                      {account.requests.slice(0, 10).map((request) => (
                        <li key={request.id}>
                          <Link
                            className="flex min-h-11 flex-wrap items-center gap-2 py-1 underline"
                            href={`/admin/requests?${new URLSearchParams({
                              request: request.id,
                              schedule: accountContext,
                            })}`}
                          >
                            <span className="font-mono tabular-nums">
                              {request.referenceNumber}
                            </span>
                            <StatusBadge status={request.status} />
                            <span className="font-mono text-xs tabular-nums text-muted-foreground">
                              {format(
                                new Date(request.createdAt),
                                "MMM d, yyyy",
                              )}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                    {(account.deletionImpact?.requestCount ??
                      account.requests.length) > 10 && (
                      <p className="mt-2 text-sm text-muted-foreground">
                        Showing latest 10 of{" "}
                        {account.deletionImpact?.requestCount}.
                      </p>
                    )}
                    <p className="mt-2 text-sm">
                      <Link
                        className="underline"
                        href={`/admin/requests?q=${encodeURIComponent(account.email)}`}
                      >
                        View all in Requests
                      </Link>
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">
                    No requests yet.
                  </p>
                )}
              </section>
            </div>

            <div className="space-y-6 border-t bg-muted/20 px-6 py-5 md:min-h-0 md:overflow-y-auto md:border-t-0 md:border-l">
              <AccountActions
                account={account}
                onClose={onClose}
                exitViewAfterRoleChange={exitViewAfterRoleChange}
              />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
