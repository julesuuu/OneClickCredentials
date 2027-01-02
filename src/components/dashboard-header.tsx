"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { UserButton } from "@daveyplate/better-auth-ui/workspace";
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
  new: "Request",
  appointments: "Appointments",
  payments: "Payments",
  documents: "Documents",
  notifications: "Notifications",
  settings: "Settings",
  security: "Security",
  help: "Help",
  "privacy-policy": "Privacy Policy",
  "terms-of-service": "Terms of Service",
  "data-protection": "Data Protection",
  cookies: "Cookie Policy",
  verification: "Verification",
};

export function DashboardHeader({ userId }: { userId: string }) {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  const section = segments[1];
  const currentSegment = segments[segments.length - 1];
  const isRequestDetail = section === "requests" && segments.length > 2 && currentSegment !== "new";
  const currentLabel = isRequestDetail
    ? routeLabels.requests
    : currentSegment
      ? routeLabels[currentSegment]
      : null;

  return (
    <header
      className="@container sticky top-0 z-50 w-full border-b bg-card pt-[env(safe-area-inset-top)]
        md:m-2 md:w-auto md:rounded-lg md:border-b-0 md:shadow-sm md:ring-1 md:ring-border"
    >
      {/* The open sidebar can leave just 7rem for the header at 200% text. */}
      <div
        className="flex min-h-[50px] items-center justify-between gap-y-2 px-[4px] py-[3px]
          @min-[23rem]:px-3 sm:@md:px-6 @max-xs:flex-wrap
          @max-xs:[&_button]:max-h-[44px] @max-xs:[&_button]:max-w-[44px]"
      >
        <div
          className="flex min-w-0 items-center gap-1 @xs:gap-1.5 @min-[23rem]:gap-2 sm:@md:gap-3"
        >
          <SidebarTrigger className="size-11 shrink-0 sm:size-8" aria-label="Toggle sidebar" />
          <Separator
            orientation="vertical"
            className="h-5 shrink-0 data-vertical:self-center @max-xs:hidden"
            aria-hidden="true"
          />
          <Breadcrumb className="min-w-0" aria-label="Breadcrumb">
            <BreadcrumbList
              className="flex-nowrap text-sm max-[375px]:text-[0.8125rem] @max-xs:gap-1"
            >
              <BreadcrumbItem className="shrink-0">
                <BreadcrumbLink asChild>
                  <Link
                    href="/dashboard"
                    className="inline-flex min-h-[40px] items-center justify-center rounded-md
                      font-medium focus-visible:outline-none focus-visible:ring-2
                      focus-visible:ring-ring focus-visible:ring-offset-2
                      @max-xs:min-w-[44px] @xs:-mx-2.5 @xs:px-2.5"
                  >
                    {currentLabel ? (
                      <>
                        <Home className="size-4 md:@md:hidden" aria-hidden="true" />
                        <span className="sr-only md:@md:not-sr-only">Dashboard</span>
                      </>
                    ) : (
                      "Dashboard"
                    )}
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              {currentLabel && (
                <>
                  <BreadcrumbSeparator
                    className="shrink-0 @max-[10rem]:hidden"
                    aria-hidden="true"
                  />
                  <BreadcrumbItem className="min-w-0">
                    <BreadcrumbPage className="truncate font-medium">{currentLabel}</BreadcrumbPage>
                  </BreadcrumbItem>
                </>
              )}
            </BreadcrumbList>
          </Breadcrumb>
        </div>
        <div
          className="flex shrink-0 items-center justify-around @max-xs:grow
            @min-[23rem]:gap-1.5 sm:@md:gap-2"
        >
          <ThemeToggle className="size-11 sm:size-8" aria-label="Toggle theme" />
          <NotificationBell key={userId} userId={userId} />
          <UserButton
            disableDefaultLinks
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
  );
}
