"use client";

import "@/lib/browser-validation";
import { AuthUIProvider } from "@daveyplate/better-auth-ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { authClient } from "@/lib/auth-client";
import { ImpersonationBar } from "@/components/impersonation-bar";

export function Providers({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <AuthUIProvider
        authClient={authClient}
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
