"use client";

import { UserButton } from "@daveyplate/better-auth-ui/workspace";
import { Home, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";

const SECTION_LABELS = new Map([
  ["", "Dashboard"],
  ["requests", "Requests"],
  ["payments", "Payments"],
  ["appointments", "Appointments"],
  ["accounts", "Accounts"],
  ["document-types", "Documents"],
  ["availability", "Availability"],
  ["privacy-policy", "Privacy Policy"],
  ["terms-of-service", "Terms of Service"],
  ["data-protection", "Data Protection"],
  ["cookies", "Cookie Policy"],
]);

const SECTIONS_WITH_IN_PAGE_HEADINGS = new Set([
  "availability",
  "privacy-policy",
  "terms-of-service",
  "data-protection",
  "cookies",
]);

export function AdminHeader() {
  const pathname = usePathname();
  const section = pathname?.split("/")[2] ?? "";
  const pageTitle = SECTION_LABELS.get(section);
  const currentLabel = section && pageTitle;
  const hasInPageHeading = SECTIONS_WITH_IN_PAGE_HEADINGS.has(section);

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-card pt-[env(safe-area-inset-top)] md:mx-2 md:mt-2 md:mb-2 md:w-auto md:rounded-lg md:border-b-0 md:shadow-sm md:ring-1 md:ring-border">
      <div className="flex h-[50px] items-center gap-3 px-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <SidebarTrigger className="shrink-0" />
          <Separator
            orientation="vertical"
            className={cn(
              "shrink-0 data-[orientation=vertical]:h-5 data-vertical:self-center",
              !hasInPageHeading &&
                "md:hidden md:group-has-data-[admin-page-heading]/admin-shell:block",
            )}
            aria-hidden="true"
          />
          {pageTitle &&
            (hasInPageHeading ? (
              <span
                aria-hidden="true"
                className="hidden truncate text-sm font-medium text-foreground md:block"
              >
                {pageTitle}
              </span>
            ) : (
              <h1
                id="admin-header-title"
                tabIndex={-1}
                className="hidden truncate text-sm font-medium text-foreground md:group-has-data-[admin-page-heading]/admin-shell:block"
              >
                {pageTitle}
              </h1>
            ))}
          <Breadcrumb className="min-w-0 md:hidden">
            <BreadcrumbList className="flex-nowrap">
              {currentLabel ? (
                <>
                  <BreadcrumbItem className="shrink-0">
                    <BreadcrumbLink asChild>
                      <Link
                        href="/admin"
                        aria-label="Dashboard"
                        className="-m-2.5 inline-flex min-h-11 min-w-11 items-center justify-center rounded-md p-2.5 font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        <Home className="size-4" aria-hidden="true" />
                      </Link>
                    </BreadcrumbLink>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator className="shrink-0" />
                  <BreadcrumbItem className="min-w-0">
                    <BreadcrumbPage className="truncate font-medium">
                      {currentLabel}
                    </BreadcrumbPage>
                  </BreadcrumbItem>
                </>
              ) : (
                <BreadcrumbItem className="min-w-0">
                  <BreadcrumbPage className="truncate font-medium">
                    Dashboard
                  </BreadcrumbPage>
                </BreadcrumbItem>
              )}
            </BreadcrumbList>
          </Breadcrumb>
        </div>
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
