import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { requireFreshSession } from "@/lib/auth-guards";
import { normalizeRole } from "@/lib/account-permissions";
import { getRoleHome } from "@/lib/role-routing";
import { AccountShell } from "@/components/account/account-shell";
import { Providers } from "@/app/providers";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/auth/sign-in");
  }

  // Fresh DB role (not the session cookie cache) decides which section
  // home Back exits to. Guard failures (e.g. banned) keep the default;
  // downstream layouts still gate those sessions.
  let roleHome = "/dashboard";
  try {
    const fresh = await requireFreshSession();
    const role = normalizeRole(fresh.user.role);
    roleHome = role ? getRoleHome(role) : "/dashboard";
  } catch {
    roleHome = "/dashboard";
  }

  return (
    <Providers>
      <AccountShell roleHome={roleHome}>{children}</AccountShell>
    </Providers>
  );
}
