import { headers } from "next/headers";
import {
  ChangePasswordCard,
  TwoFactorCard,
} from "@daveyplate/better-auth-ui";
import { auth } from "@/lib/auth";
import { SetPasswordCard } from "@/components/security/set-password-card";

export default async function SecurityPage() {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  const accounts = session
    ? await auth.api.listUserAccounts({ headers: requestHeaders })
    : [];
  const hasPassword = accounts.some(
    (account) => account.providerId === "credential",
  );

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Security
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your password and add a second step when you sign in.
        </p>
      </div>
      <div className="flex w-full flex-col gap-4 md:gap-6">
        {hasPassword ? <ChangePasswordCard /> : <SetPasswordCard />}
        {hasPassword && <TwoFactorCard />}
      </div>
    </div>
  );
}
