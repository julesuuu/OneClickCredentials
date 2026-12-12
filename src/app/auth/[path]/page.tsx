import { AuthView } from "@daveyplate/better-auth-ui";
import { authViewPaths } from "@daveyplate/better-auth-ui/server";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";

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
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  const redirectUrl = session ? "/dashboard" : "/";

  return (
    <div className="flex min-h-dvh flex-col bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-base font-semibold tracking-tight"
          >
            <Image src="/icon.svg" alt="" width={28} height={29} className="h-7 w-auto" />
            OneClick Credentials
          </Link>
          <Button variant="ghost" size="sm" className="min-h-11" asChild>
            <Link href={redirectUrl}>
              <ArrowLeft aria-hidden data-icon="inline-start" />
              {session ? "Dashboard" : "Home"}
            </Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-5 px-4 py-6 sm:py-12">
        <AuthView
          socialLayout="grid"
          redirectTo="/dashboard"
          path={path}
          classNames={{
            base: "w-full max-w-none",
            title: "text-2xl font-semibold tracking-tight",
            form: { input: "min-h-11 text-base", button: "min-h-11" },
          }}
        />

        {path === "sign-in" && (
          <Link href="/help" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">
            Student Help
          </Link>
        )}

        {!["callback", "sign-out"].includes(path) && (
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
    </div>
  );
}
