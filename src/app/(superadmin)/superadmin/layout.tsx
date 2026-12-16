import { redirect } from "next/navigation";
import { SuperadminHeader } from "@/components/superadmin-header";
import {
  isAuthError,
  logAndRethrowAuthError,
  requireSuperadmin,
  resolveAuthDestination,
} from "@/lib/auth-guards";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  try {
    await requireSuperadmin();
  } catch (error) {
    if (!isAuthError(error)) {
      logAndRethrowAuthError("Superadmin layout guard failed", error);
    }
    redirect((await resolveAuthDestination()) ?? "/auth/sign-in");
  }

  return (
    <div className="flex min-h-dvh w-full flex-col">
      <SuperadminHeader />
      <main className="flex-1 overflow-auto p-6">{children}</main>
    </div>
  );
}
