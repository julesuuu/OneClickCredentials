import { Suspense } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import {
  ChangePasswordCard,
  TwoFactorCard,
} from "@daveyplate/better-auth-ui";
import { auth } from "@/lib/auth";
import { SetPasswordCard } from "./SetPasswordCard";

export const metadata: Metadata = { title: "Security" };

async function SecurityCards() {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  const accounts = session
    ? await auth.api.listUserAccounts({ headers: requestHeaders })
    : [];
  const hasPassword = accounts.some(
    (account) => account.providerId === "credential",
  );

  return (
    <div className="student-security flex w-full flex-col gap-5">
      {hasPassword ? <ChangePasswordCard /> : <SetPasswordCard />}
      {hasPassword && (
        <TwoFactorCard classNames={{ dialog: { header: "student-security-dialog-header" } }} />
      )}
    </div>
  );
}

export default function SecurityPage() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <div>
        <h1 id="security-heading" tabIndex={-1} className="text-2xl font-bold tracking-tight sm:text-3xl">
          Security
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your password and add a second step when you sign in.
        </p>
      </div>
      <Suspense fallback={
        <div className="student-security flex w-full flex-col gap-5" aria-label="Loading security settings">
          {[0, 1, 2].map((card) => (
            <div key={card} className="h-40 rounded-xl border border-border/70 bg-card" />
          ))}
        </div>
      }>
        <SecurityCards />
      </Suspense>
    </div>
  );
}
