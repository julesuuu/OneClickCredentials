"use client";

import { LogIn, UserRound, UserRoundPlus } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
import type { ComponentProps } from "react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { authClient } from "@/lib/auth-client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

const PublicAccountMenu = dynamic(() => import("./public-account-menu"), {
  loading: () => <AccountTrigger disabled />,
});

export function AccountTrigger(props: ComponentProps<typeof Button>) {
  return (
    <Button variant="ghost" size="icon" className="sm:size-11" aria-label="Account menu" {...props}>
      <span className="flex size-8 items-center justify-center rounded-full bg-muted">
        <UserRound aria-hidden className="size-4" />
      </span>
    </Button>
  );
}

function AccountMenu() {
  const { data, isPending } = authClient.useSession();
  if (data?.user) return <PublicAccountMenu trigger={<AccountTrigger />} />;
  if (isPending) return <AccountTrigger disabled />;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <AccountTrigger />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href="/auth/sign-in"><LogIn />Sign In</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/auth/sign-up"><UserRoundPlus />Sign Up</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function PublicHeader({
  accountMenu,
  showMobileHelp = false,
}: {
  accountMenu?: React.ReactNode;
  showMobileHelp?: boolean;
}) {
  return (
    <header className="sticky top-0 z-50 w-full shrink-0 border-b border-border/80 bg-background pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-2 px-3 sm:px-6">
        <Link
          href="/"
          className="flex min-w-28 flex-1 items-center gap-1 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-2"
          aria-label="OneClick Credentials home"
        >
          <Image
            src="/icon.svg"
            alt=""
            width={28}
            height={29}
            loading="eager"
            className="h-7 w-auto"
            aria-hidden="true"
          />
          <span className="text-sm font-semibold leading-tight tracking-tight text-foreground min-[360px]:text-base sm:text-lg">
            OneClick Credentials
          </span>
        </Link>
        <nav className="ml-auto flex items-center gap-1 sm:gap-2" aria-label="Main navigation">
          {showMobileHelp && (
            <Button asChild variant="ghost" className="min-h-11 px-2 lg:hidden">
              <Link href="/help">Help</Link>
            </Button>
          )}
          <ThemeToggle className="sm:size-11" />
          {accountMenu ?? <AccountMenu />}
        </nav>
      </div>
    </header>
  );
}
