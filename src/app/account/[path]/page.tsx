import { AccountView } from "@daveyplate/better-auth-ui";
import { accountViewPaths } from "@daveyplate/better-auth-ui/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { normalizeRole } from "@/lib/account-permissions";
import {
  isAuthError,
  logAndRethrowAuthError,
  requireFreshSession,
  resolveAuthDestination,
} from "@/lib/auth-guards";
import {
  labelForSegment,
  studentRedirectForSegment,
} from "@/lib/account-shell";

export const dynamicParams = false;
// Auth-dependent (student redirect below) — must render per request,
// not from the static params prerender.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ path: string }>;
}): Promise<Metadata> {
  const { path } = await params;
  return { title: `${labelForSegment(path)} | Account Settings` };
}

export function generateStaticParams() {
  return Object.values(accountViewPaths).map((path) => ({ path }));
}

export default async function AccountPage({
  params,
}: {
  params: Promise<{ path: string }>;
}) {
  const { path } = await params;

  // Students use the workspace profile/security pages instead. Fresh DB
  // role decides (never the cookie cache). Auth failures (e.g. a banned
  // student) redirect through the shared destination resolver instead of
  // rendering the account cards; infrastructure errors rethrow.
  let isStudent = false;
  try {
    const fresh = await requireFreshSession();
    isStudent = normalizeRole(fresh.user.role) === "user";
  } catch (error) {
    if (isAuthError(error)) {
      redirect((await resolveAuthDestination()) ?? "/auth/sign-in");
    }
    logAndRethrowAuthError("Failed to resolve account redirect", error);
  }
  if (isStudent) {
    redirect(studentRedirectForSegment(path));
  }

  // hideNav: the account shell provides the header bar and
  // Account/Security navigation; the library keeps the cards.
  return <AccountView path={path} hideNav />;
}
