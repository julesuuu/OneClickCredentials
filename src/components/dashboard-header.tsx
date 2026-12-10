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
import { Home, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";

const routeLabels: Record<string, string> = {
  onboarding: "Onboarding",
  requests: "Requests",
  transactions: "Transactions",
  profile: "Profile",
  new: "New Request",
  appointments: "Appointments",
  payments: "Payments",
  documents: "Documents",
  notifications: "Notifications",
  settings: "Settings",
  security: "Security",
  verification: "Verification",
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
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:p-4 focus:bg-background focus:text-primary-text"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
        <div className="flex h-14 items-center justify-between px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <SidebarTrigger className="size-11 shrink-0 sm:size-8" aria-label="Toggle sidebar" />
            <Separator orientation="vertical" className="h-5 shrink-0" aria-hidden="true" />
            <Breadcrumb className="min-w-0" aria-label="Breadcrumb">
              <BreadcrumbList className="flex-nowrap text-sm">
                <BreadcrumbItem className="shrink-0">
                  <BreadcrumbLink asChild>
                    <Link
                      href="/dashboard"
                      className="-m-2.5 inline-flex items-center justify-center rounded-md p-2.5 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                      {currentLabel ? (
                        <>
                          <Home className="h-4 w-4 md:hidden" aria-hidden="true" />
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
                    <BreadcrumbSeparator className="shrink-0" aria-hidden="true" />
                    <BreadcrumbItem className="min-w-0">
                      <BreadcrumbPage className="truncate font-medium">{currentLabel}</BreadcrumbPage>
                    </BreadcrumbItem>
                  </>
                )}
              </BreadcrumbList>
            </Breadcrumb>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggle className="size-11 sm:size-8" aria-label="Toggle theme" />
            <NotificationBell key={userId} userId={userId} />
            <UserButton
              size="icon"
              trigger={
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-11 sm:size-8"
                  aria-label="Account menu"
                >
                  <UserRound className="size-5" aria-hidden="true" />
                </Button>
              }
            />
          </div>
        </div>
      </header>
    </>
  );
}