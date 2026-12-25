"use client";

import Link from "next/link";
import { format } from "date-fns";
import { BadgeCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatEnumValue } from "@/lib/utils";
import type { AccountActor } from "@/lib/account-permissions";
import { StatusBadge } from "../status-badge";
import type { AccountDetail } from "./account-types";

export function AccountSummary({
  account,
  viewer,
}: {
  account: AccountDetail;
  viewer: AccountActor;
}) {
  return (
    <div data-account-summary="" className="@container space-y-6">
      <section>
        <h3 className="text-sm font-medium text-muted-foreground">Account</h3>
        <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-4 text-sm @xs:grid-cols-2 [&>*]:min-w-0">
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
            <dt className="text-muted-foreground">Two-factor authentication</dt>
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
            <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-4 text-sm @xs:grid-cols-2 [&>*]:min-w-0">
              <div>
                <dt className="text-muted-foreground">Full name</dt>
                <dd className="font-medium">
                  {account.studentProfile.fullName}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Student number</dt>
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
                <dd>{formatEnumValue(account.studentProfile.yearLevel)}</dd>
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
  );
}
