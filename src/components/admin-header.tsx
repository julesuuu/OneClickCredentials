"use client";

import { SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { UserButton } from "@daveyplate/better-auth-ui";
import { UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";

export function AdminHeader() {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
      <div className="flex h-14 items-center gap-3 px-4">
        <SidebarTrigger />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <ThemeToggle />
          <UserButton
            size="icon"
            trigger={
              <Button variant="ghost" size="icon" aria-label="Account menu">
                <UserRound className="size-5" aria-hidden="true" />
              </Button>
            }
          />
        </div>
      </div>
    </header>
  );
}
