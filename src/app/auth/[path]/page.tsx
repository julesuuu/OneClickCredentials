import { AuthView, UserButton, type AuthViewClassNames } from "@daveyplate/better-auth-ui";
import { authLocalization, authViewPaths } from "@daveyplate/better-auth-ui/server";
import Link from "next/link";
import { AuthModeCard } from "@/components/auth-mode-card";
import { HelpButton } from "@/components/help-button";
import { AccountTrigger, PublicHeader } from "@/components/public-header";
import { authModeFromPath } from "@/lib/auth-mode";
import { helpGuideForAuthPath } from "@/lib/help-links";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.values(authViewPaths).map((path) => ({ path }));
}

const authViewClassNames: AuthViewClassNames = {
  base: "w-full max-w-none",
  content: "grid-cols-1 wrap-anywhere",
  title: "text-2xl font-semibold tracking-tight",
  form: {
    input: "min-h-11 border-auth-input text-base",
    button: "h-auto min-h-11 py-2 whitespace-normal",
    forgotPasswordLink:
      "rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
  },
};

export default async function AuthPage({
  params,
}: {
  params: Promise<{ path: string }>;
}) {
  const { path } = await params;
  const showsLegalAndHelp = !["callback", "sign-out"].includes(path);
  const credentialMode = authModeFromPath(path);

  return (
    <div className="flex min-h-dvh flex-col bg-muted/30">
      <PublicHeader accountMenu={<UserButton size="icon" trigger={<AccountTrigger />} />} />
      <main
        id="main-content"
        className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center gap-5 px-4 pt-8 pb-16 sm:pt-14 sm:pb-20"
      >
        {credentialMode ? (
          <AuthModeCard
            initialMode={credentialMode}
            redirectTo="/dashboard"
            classNames={authViewClassNames}
            descriptions={{
              "sign-in": authLocalization.SIGN_IN_DESCRIPTION,
              "sign-up": authLocalization.SIGN_UP_DESCRIPTION,
            }}
          />
        ) : (
          <AuthView
            socialLayout="vertical"
            redirectTo="/dashboard"
            path={path}
            classNames={authViewClassNames}
          />
        )}

        {showsLegalAndHelp && (
          <p className="max-w-xs text-center text-xs leading-relaxed text-muted-foreground">
            By continuing, you agree to our{" "}
            <Link
              className="rounded-sm text-foreground underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href="/terms-of-service"
            >
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link
              className="rounded-sm text-foreground underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href="/privacy-policy"
            >
              Privacy Policy
            </Link>
            .
          </p>
        )}
        {showsLegalAndHelp && <HelpButton guide={helpGuideForAuthPath(path)} />}
      </main>
    </div>
  );
}
