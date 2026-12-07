/**
 * Students can set a contact email that differs from the address they sign in
 * with. Deliver notifications there when it is present, and fall back to the
 * account email otherwise.
 */
export function resolveRecipientEmail(
  contactEmail: string | null | undefined,
  fallback: string,
): string;
export function resolveRecipientEmail(
  contactEmail: string | null | undefined,
  fallback: string | null | undefined,
): string | null;
export function resolveRecipientEmail(
  contactEmail: string | null | undefined,
  fallback: string | null | undefined,
): string | null {
  return contactEmail?.trim() || fallback?.trim() || null;
}
