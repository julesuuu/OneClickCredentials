"use client";

import { ThemeToggle } from "@/components/ui/theme-toggle";
import { UserButton } from "@daveyplate/better-auth-ui/workspace";

export function SuperadminHeader() {
  return (
    <header className="z-50 w-full border-b bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-backdrop-filter:bg-background/60 sm:sticky sm:top-0">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-2 px-4">
        <span className="text-sm font-semibold">Superadmin</span>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <UserButton size="icon" className="size-11 sm:size-8" aria-label="Account menu" />
        </div>
      </div>
    </header>
  );
}
