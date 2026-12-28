// Profile contact addresses have no ownership check. Only trust the account.
export function resolveRecipientEmail(account: {
  email: string;
  emailVerified: boolean;
}): string | null {
  return account.emailVerified === true ? account.email.trim() || null : null;
}
