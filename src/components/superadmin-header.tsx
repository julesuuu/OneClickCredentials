"use client";

import { ThemeToggle } from "@/components/ui/theme-toggle";
import { UserButton } from "@daveyplate/better-auth-ui";

export function SuperadminHeader() {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
      <div className="flex h-14 items-center justify-between px-4">
        <span className="text-sm font-semibold">Superadmin</span>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <UserButton size="icon" />
        </div>
      </div>
    </header>
  );
}
