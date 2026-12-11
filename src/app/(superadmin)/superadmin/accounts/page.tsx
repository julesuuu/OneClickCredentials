import { requireAccountManager } from "@/lib/account-authorization";
import AccountsManager from "@/app/(admin)/admin/accounts/AccountsManager";

export default async function SuperadminAccountsPage() {
  const viewer = await requireAccountManager();
  return <AccountsManager viewer={viewer} />;
}
