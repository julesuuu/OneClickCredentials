import { AuthView } from "@daveyplate/better-auth-ui";
import { authLocalization, authViewPaths } from "@daveyplate/better-auth-ui/server";
import Link from "next/link";
import { HelpButton } from "@/components/help-button";
import { PublicHeader } from "@/components/public-header";
import { helpGuideForAuthPath } from "@/lib/help-links";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.values(authViewPaths).map((path) => ({ path }));
}

export default async function AuthPage({
  params,
}: {
  params: Promise<{ path: string }>;
}) {
  const { path } = await params;
  const showsLegalAndHelp = !["callback", "sign-out"].includes(path);
  const credentialView =
    path === authViewPaths.SIGN_IN
      ? "SIGN_IN"
      : path === authViewPaths.SIGN_UP
        ? "SIGN_UP"
        : null;

  return (
    <div className="flex min-h-dvh flex-col bg-muted/30">
      <PublicHeader />
      <main id="main-content" className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-5 px-4 pt-6 pb-20 sm:pt-12 sm:pb-20">
        <AuthView
          socialLayout="vertical"
          redirectTo="/dashboard"
          path={path}
          cardHeader={
            credentialView && (
              <>
                <h1 className="text-2xl leading-none font-semibold tracking-tight">
                  {authLocalization[credentialView]}
                </h1>
                <p className="text-xs text-muted-foreground md:text-sm">
                  {authLocalization[`${credentialView}_DESCRIPTION`]}
                </p>
              </>
            )
          }
          classNames={{
            base: "w-full max-w-none",
            content: "grid-cols-1 wrap-anywhere",
            title: "text-2xl font-semibold tracking-tight",
            form: {
              input: "min-h-11 border-auth-input text-base",
              button: "h-auto min-h-11 py-2 whitespace-normal",
            },
          }}
        />

        {showsLegalAndHelp && (
          <p className="max-w-xs text-center text-xs leading-relaxed text-muted-foreground">
            By continuing, you agree to our{" "}
            <Link
              className="text-foreground underline underline-offset-2"
              href="/terms-of-service"
            >
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link
              className="text-foreground underline underline-offset-2"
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
