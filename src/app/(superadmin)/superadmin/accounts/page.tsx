import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import {
  isAuthError,
  logAndRethrowAuthError,
  requireSuperadmin,
  resolveAuthDestination,
} from "@/lib/auth-guards";
import type { AccountActor } from "@/lib/account-permissions";
import { accountQueryKeys } from "@/lib/account-query-keys";
import AccountsManager from "@/app/(admin)/admin/accounts/AccountsManager";
import { readAccountListQuery } from "@/app/(admin)/admin/accounts/account-list-query";
import { listAccounts } from "@/app/(admin)/admin/accounts/actions";

export const metadata: Metadata = {
  title: "Accounts · Superadmin | OneClick Credentials",
};

export default async function SuperadminAccountsPage({ searchParams }: PageProps<"/superadmin/accounts">) {
  let viewer: AccountActor;
  try {
    const session = await requireSuperadmin();
    viewer = { id: session.user.id, role: "superadmin" };
  } catch (error) {
    if (!isAuthError(error)) {
      logAndRethrowAuthError("Superadmin accounts guard failed", error);
    }
    redirect((await resolveAuthDestination()) ?? "/auth/sign-in");
  }

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first !== undefined) params.set(key, first);
  }
  const query = readAccountListQuery(params, true);
  const client = new QueryClient();
  await client.prefetchQuery({
    queryKey: accountQueryKeys.list(viewer, query),
    queryFn: () => listAccounts(query),
  });

  return (
    <HydrationBoundary state={dehydrate(client)}>
      <AccountsManager viewer={viewer} createDialogLayout="wide-form" />
    </HydrationBoundary>
  );
}
