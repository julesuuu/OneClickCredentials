/**
 * Pure helpers for the account settings shell (`/account/*`).
 *
 * Section ids/labels mirror better-auth-ui's default account views and
 * localization: the settings view is labelled "Account".
 */

export const ACCOUNT_SECTIONS = [
  { id: "settings", label: "Account", href: "/account/settings" },
  { id: "security", label: "Security", href: "/account/security" },
] as const;

export type AccountSection = (typeof ACCOUNT_SECTIONS)[number];

export function accountSectionForSegment(
  segment: string | undefined | null,
): AccountSection | null {
  if (!segment) return null;
  return ACCOUNT_SECTIONS.find((section) => section.id === segment) ?? null;
}

/** Bar/breadcrumb title for an account segment, with a prettified fallback. */
export function labelForSegment(segment: string | undefined | null): string {
  const known = accountSectionForSegment(segment);
  if (known) return known.label;
  if (!segment) return ACCOUNT_SECTIONS[0].label;

  const words = segment.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** `/account/settings` -> `settings`; `/account` -> `""`. */
export function segmentFromPathname(pathname: string): string {
  return pathname.split("/").filter(Boolean)[1] ?? "";
}

const ROLE_HOME_LABELS: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/admin": "Admin",
  "/superadmin/accounts": "Accounts",
};

/** Where a student landing on `/account/<segment>` is sent instead. */
export function studentRedirectForSegment(segment: string): string {
  if (segment === "settings") return "/dashboard/profile";
  if (segment === "security") return "/dashboard/security";
  return "/dashboard";
}

export function roleHomeLabel(roleHome: string): string {
  return ROLE_HOME_LABELS[roleHome] ?? "Home";
}
