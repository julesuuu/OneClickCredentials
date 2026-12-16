"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";
import {
  ACCOUNT_SECTIONS,
  accountSectionForSegment,
  labelForSegment,
  roleHomeLabel,
  segmentFromPathname,
} from "@/lib/account-shell";

const linkFocusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";

export function AccountShell({
  roleHome,
  children,
}: {
  roleHome: string;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const router = useRouter();

  const segment = segmentFromPathname(pathname);
  const title = labelForSegment(segment);
  const activeSection = accountSectionForSegment(segment);

  // Back always exits to the user's section home, regardless of how
  // they arrived at the account page.
  const handleBack = () => {
    router.push(roleHome);
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-3 sm:gap-3 sm:px-6">
          <Button
            type="button"
            variant="ghost"
            onClick={handleBack}
            className="-ml-2 shrink-0"
          >
            <ArrowLeft aria-hidden="true" />
            Back
          </Button>
          <span className="min-w-0 truncate text-sm font-semibold md:hidden">
            {title}
          </span>
          <Separator
            orientation="vertical"
            className="hidden h-5 shrink-0 md:block"
            aria-hidden="true"
          />
          <Breadcrumb className="hidden min-w-0 md:block" aria-label="Breadcrumb">
            <BreadcrumbList className="flex-nowrap text-sm">
              <BreadcrumbItem className="shrink-0">
                <BreadcrumbLink asChild>
                  <Link
                    href={roleHome}
                    className={cn(
                      "-m-2.5 inline-flex items-center justify-center rounded-md p-2.5 font-medium",
                      linkFocusRing,
                    )}
                  >
                    {roleHomeLabel(roleHome)}
                    <span className="sr-only">{roleHomeLabel(roleHome)}</span>
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="shrink-0" aria-hidden="true" />
              <BreadcrumbItem className="min-w-0">
                <BreadcrumbPage className="truncate font-medium">
                  {title}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="ml-auto flex shrink-0 items-center">
            <ThemeToggle className="size-11 sm:size-8" />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-4 sm:px-6 md:py-6">
        <nav aria-label="Account settings" className="mb-4 md:hidden">
          <div className="flex rounded-full bg-muted p-1">
            {ACCOUNT_SECTIONS.map((section) => {
              const isActive = activeSection?.id === section.id;
              return (
                <Link
                  key={section.id}
                  href={section.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 flex-1 items-center justify-center rounded-full text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
                    linkFocusRing,
                    isActive &&
                      "bg-background font-semibold text-primary-text shadow-sm hover:text-primary-text",
                  )}
                >
                  {section.label}
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="flex flex-col gap-4 md:flex-row md:gap-12">
          <nav
            aria-label="Account settings"
            className="hidden w-48 shrink-0 md:block lg:w-60"
          >
            <div className="flex flex-col gap-1">
              {ACCOUNT_SECTIONS.map((section) => {
                const isActive = activeSection?.id === section.id;
                return (
                  <Link
                    key={section.id}
                    href={section.href}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center rounded-md px-3 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground md:min-h-9",
                      linkFocusRing,
                      isActive &&
                        "bg-primary/10 font-semibold text-primary-text hover:text-primary-text",
                    )}
                  >
                    {section.label}
                  </Link>
                );
              })}
            </div>
          </nav>
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </main>
    </div>
  );
}
