import { AuthView } from "@daveyplate/better-auth-ui";
import { authViewPaths } from "@daveyplate/better-auth-ui/server";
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

  return (
    <div className="flex min-h-dvh flex-col bg-muted/30">
      <PublicHeader />
      <main id="main-content" className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-5 px-4 pt-6 pb-20 sm:pt-12 sm:pb-20">
        <AuthView
          socialLayout="vertical"
          redirectTo="/dashboard"
          path={path}
          classNames={{
            base: "w-full max-w-none",
            title: "text-2xl font-semibold tracking-tight",
            form: { input: "min-h-11 text-base", button: "min-h-11" },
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
      </main>

      {showsLegalAndHelp && (
        <HelpButton guide={helpGuideForAuthPath(path)} />
      )}
    </div>
  );
}
