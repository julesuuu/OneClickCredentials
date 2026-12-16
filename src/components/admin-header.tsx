"use client";

import { SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { UserButton } from "@daveyplate/better-auth-ui";
import { UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { AdminSearch } from "@/components/admin-search";

export function AdminHeader() {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
      <div className="flex h-14 items-center gap-3 px-4">
        <SidebarTrigger />
        <Separator orientation="vertical" className="hidden h-6 shrink-0 sm:block" />
        <AdminSearch />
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
