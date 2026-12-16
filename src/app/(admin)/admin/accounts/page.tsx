import { requireAccountManager } from "@/lib/account-authorization";
import AccountsManager from "./AccountsManager";

export default async function AccountsPage() {
  const viewer = await requireAccountManager();
  return <AccountsManager viewer={viewer} createDialogLayout="wide-form" />;
}
