"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { UserButton } from "@daveyplate/better-auth-ui";
import { NotificationBell } from "@/components/notifications/notification-bell";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { Home } from "lucide-react";
const routeLabels: Record<string, string> = {
  onboarding: "Onboarding",
  requests: "Requests",
  transactions: "Transactions",
  profile: "Profile",
  new: "New Request",
};

export function DashboardHeader({ userId }: { userId: string }) {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  const section = segments[1];
  const currentSegment = segments[segments.length - 1];
  const isRequestDetail =
    section === "requests" && segments.length > 2 && currentSegment !== "new";
  const currentLabel = isRequestDetail
    ? routeLabels.requests
    : currentSegment
      ? routeLabels[currentSegment]
      : null;

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
      <div className="flex h-14 items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-5" />
          <Breadcrumb>
            <BreadcrumbList className="text-sm">
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href="/dashboard" className="font-medium">
                    {currentLabel ? (
                      <>
                        <Home className="h-4 w-4 md:hidden" />
                        <span className="hidden md:inline">Dashboard</span>
                      </>
                    ) : (
                      "Dashboard"
                    )}
                    <span className="sr-only">Dashboard</span>
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              {currentLabel && (
                <>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbPage className="font-medium">
                      {currentLabel}
                    </BreadcrumbPage>
                  </BreadcrumbItem>
                </>
              )}
            </BreadcrumbList>
          </Breadcrumb>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <NotificationBell key={userId} userId={userId} />
          <UserButton size="icon" />
        </div>
      </div>
    </header>
  );
}
