import { AccountView } from "@daveyplate/better-auth-ui";
import { accountViewPaths } from "@daveyplate/better-auth-ui/server";
import type { Metadata } from "next";
import { labelForSegment } from "@/lib/account-shell";

export const dynamicParams = false;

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

  // hideNav: the account shell provides the header bar and
  // Account/Security navigation; the library keeps the cards.
  return <AccountView path={path} hideNav />;
}
