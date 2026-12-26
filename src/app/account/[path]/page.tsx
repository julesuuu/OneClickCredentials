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
  // Card slot overrides keep the library rows usable at enlarged text:
  // footers/cells wrap instead of pushing actions offscreen, buttons
  // cap at the card width and wrap their labels (height grows), and
  // card dialogs constrain their grid track like our DialogContent.
  const wrappingButton =
    "h-auto min-h-11 max-w-full whitespace-normal py-2 sm:min-h-9";
  return (
    <AccountView
      path={path}
      hideNav
      classNames={{
        card: {
          footer: "flex-wrap",
          cell: "flex-wrap [&>*]:min-w-0 [&>*]:wrap-anywhere",
          button: wrappingButton,
          primaryButton: wrappingButton,
          secondaryButton: wrappingButton,
          outlineButton: wrappingButton,
          destructiveButton: wrappingButton,
          dialog: {
            content:
              "grid-cols-[minmax(0,1fr)] max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain",
            footer:
              "max-md:[&_button]:max-w-full max-md:[&_button]:whitespace-normal",
          },
        },
      }}
    />
  );
}
