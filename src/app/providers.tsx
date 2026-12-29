"use client";

import "@/lib/browser-validation";
import { AuthUIProvider } from "@daveyplate/better-auth-ui/workspace";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { authClient } from "@/lib/auth-client";
import { ImpersonationBar } from "@/components/impersonation-bar";
import { syncDraftOwner } from "./(student)/dashboard/requests/new/draft";

export function Providers({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [queryClient] = useState(() => new QueryClient());
  const { data, isPending, error } = authClient.useSession();
  const userId = data?.user.id;

  useEffect(() => {
    if (!isPending && !error) syncDraftOwner(userId ?? null);
  }, [userId, isPending, error]);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthUIProvider
        authClient={authClient}
        changeEmail={false}
        navigate={router.push}
        replace={router.replace}
        onSessionChange={() => {
          router.refresh();
        }}
        redirectTo="/dashboard"
        social={{
          providers: ["google"],
        }}
        emailVerification={{
          otp: true,
        }}
        localization={{
          EMAIL_VERIFICATION_DESCRIPTION:
            "Enter the 6-digit code we emailed you. If you don’t see it, check your spam or junk folder.",
        }}
        twoFactor={["otp", "totp"]}
        Link={Link}
        deleteUser={{
          verification: true,
        }}
      >
        {children}
        <ImpersonationBar />
      </AuthUIProvider>
    </QueryClientProvider>
  );
}
