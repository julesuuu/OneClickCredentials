"use client";

import { useId, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RedirectToSignIn, UserButton } from "@daveyplate/better-auth-ui";
import { ChevronRight, Scale } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

export interface WorkspaceNavItem {
  title: string;
  url: string;
  icon: LucideIcon;
  hidden?: boolean;
  disabled?: boolean;
  disabledHref?: string;
  disabledDescription?: string;
  match?: "exact" | "prefix";
  badge?: number;
  badgeLabel?: string;
  badgeAriaLabel?: string;
  badgeClassName?: string;
  subtext?: string;
}

export interface WorkspaceNavGroup {
  title: string;
  items: WorkspaceNavItem[];
}

const legalPages = [
  ["Privacy Policy", "privacy-policy"],
  ["Terms of Service", "terms-of-service"],
  ["Data Protection", "data-protection"],
  ["Cookie Policy", "cookies"],
] as const;

interface WorkspaceSidebarProps {
  navigation: WorkspaceNavGroup[];
  navLabel: string;
  legalHrefPrefix: "/dashboard" | "/admin";
  brandHref?: string;
  activeMatch?: "exact" | "prefix";
  menuItemClassName?: string;
  redirectToSignIn?: boolean;
  disableDefaultLinks?: boolean;
}

const selectedPage =
  "data-active:bg-sidebar-primary/12 data-active:text-orange-800 dark:data-active:text-orange-300 data-active:font-semibold data-active:ring-1 data-active:ring-inset data-active:ring-sidebar-primary/20 data-active:[&>svg]:text-primary-text";

export function WorkspaceSidebar({
  navigation,
  navLabel,
  legalHrefPrefix,
  brandHref,
  activeMatch = "exact",
  menuItemClassName = selectedPage,
  redirectToSignIn = false,
  disableDefaultLinks = false,
}: WorkspaceSidebarProps) {
  const pathname = usePathname();
  const { open, isMobile, setOpen, setOpenMobile } = useSidebar();
  const hintIdBase = useId();
  const isLegalRoute = legalPages.some(
    ([, path]) => pathname === `${legalHrefPrefix}/${path}`,
  );
  const [legalMenuState, setLegalMenuState] = useState<{
    pathname: string;
    expanded: boolean;
  } | null>(null);
  const legalExpanded =
    legalMenuState?.pathname === pathname
      ? legalMenuState.expanded
      : isLegalRoute;
  const legalSubmenuId = `${hintIdBase}-legal-submenu`;

  const renderNavigationGroup = (group: WorkspaceNavGroup) => {
    const groupLabelId = `${hintIdBase}-group-${group.title
      .replace(/\s+/g, "-")
      .toLowerCase()}`;
    return (
      <SidebarGroup
        key={group.title}
        role="group"
        aria-labelledby={groupLabelId}
      >
        <SidebarGroupLabel id={groupLabelId}>{group.title}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {group.items
            .filter((item) => !item.hidden)
            .map((item) => {
              const itemMatch = item.match ?? activeMatch;
              const isActive =
                itemMatch === "prefix"
                  ? pathname === item.url || pathname.startsWith(`${item.url}/`)
                  : pathname === item.url;
              const Icon = item.icon;
              const itemTooltip = item.disabledDescription ??
                (item.badge && item.badgeAriaLabel
                  ? `${item.title} · ${item.badgeAriaLabel}`
                  : item.title);
              const hintId = `${hintIdBase}-${item.title
                .replace(/\s+/g, "-")
                .toLowerCase()}`;
              return (
                <SidebarMenuItem
                  key={item.title}
                  className="pb-1 group-data-[collapsible=icon]:my-1"
                >
                  {item.disabled ? (
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={itemTooltip}
                      className={`h-auto min-h-11 group-data-[collapsible=icon]:min-h-0 py-1.5 whitespace-normal [&>span:last-child]:!whitespace-normal [&>span:last-child]:!overflow-visible md:[&>span:last-child]:!whitespace-nowrap md:[&>span:last-child]:!overflow-hidden ${menuItemClassName}`}
                    >
                      <Link
                        href={item.disabledHref ?? item.url}
                        aria-describedby={hintId}
                        onClick={() => setOpenMobile(false)}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="flex min-w-0 flex-col leading-tight">
                          <span className="break-words md:truncate">
                            {item.title}
                          </span>
                          <span
                            id={hintId}
                            className="break-words text-xs font-normal text-muted-foreground md:truncate"
                          >
                            {item.disabledDescription}
                          </span>
                        </span>
                      </Link>
                    </SidebarMenuButton>
                  ) : (
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={itemTooltip}
                      className={`${
                        item.subtext ? "py-1.5" : ""
                      } h-auto min-h-11 whitespace-normal group-data-[collapsible=icon]:min-h-0 [&>span:last-child]:!whitespace-normal [&>span:last-child]:!overflow-visible md:h-8 md:whitespace-nowrap md:[&>span:last-child]:!whitespace-nowrap md:[&>span:last-child]:!overflow-hidden ${menuItemClassName}`}
                    >
                      <Link
                        href={item.url}
                        aria-current={isActive ? "page" : undefined}
                        aria-describedby={item.badge && item.badgeAriaLabel ? `${hintId}-count` : undefined}
                        onClick={() => setOpenMobile(false)}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {item.subtext ? (
                          <span className="flex min-w-0 flex-1 flex-col leading-tight">
                            <span className="break-words md:truncate">
                              {item.title}
                            </span>
                            <span className="break-words text-xs font-normal text-muted-foreground md:truncate">
                              {item.subtext}
                            </span>
                          </span>
                        ) : (
                          <span className="min-w-0 whitespace-normal break-words md:truncate">
                            {item.title}
                          </span>
                        )}
                      </Link>
                    </SidebarMenuButton>
                  )}
                  {item.badge ? (
                    <SidebarMenuBadge
                      id={`${hintId}-count`}
                      role={item.badgeAriaLabel ? "img" : undefined}
                      aria-label={item.badgeAriaLabel}
                      className={`bg-orange-100 text-orange-800! dark:bg-orange-950 dark:text-orange-300! ${item.badgeClassName ?? ""}`}
                    >
                      {item.badge > 99 ? "99+" : item.badge}
                      {item.badgeLabel ? ` ${item.badgeLabel}` : null}
                    </SidebarMenuBadge>
                  ) : null}
                </SidebarMenuItem>
              );
            })}
        </SidebarMenu>
      </SidebarGroupContent>
      </SidebarGroup>
    );
  };

  const brandContent = (
    <>
      <div className="flex aspect-square size-8 items-center justify-center rounded-lg">
        <Image
          src="/icon.svg"
          alt="OneClick Credentials"
          width={28}
          height={29}
          className="h-7 w-auto"
        />
      </div>
      <div className="grid flex-1 text-left leading-tight text-base">
        <span className="truncate font-semibold">OneClick Credentials</span>
      </div>
    </>
  );

  return (
    <>
      {/* Layouts already server-guard auth, so render the sidebar in the
          first paint; gating on client session made it pop in and push
          the page content over on slower devices. */}
      <TooltipProvider delayDuration={0}>
        <Sidebar collapsible="icon" variant="floating">
           <SidebarHeader className="pr-14 md:pr-2">
            <SidebarMenu>
              <SidebarMenuItem>
                {brandHref ? (
                  <SidebarMenuButton size="lg" asChild>
                    <Link
                      href={brandHref}
                      aria-label="Dashboard"
                      onClick={() => setOpenMobile(false)}
                    >
                      {brandContent}
                    </Link>
                  </SidebarMenuButton>
                ) : (
                  <SidebarMenuButton size="lg">
                    {brandContent}
                  </SidebarMenuButton>
                )}
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarHeader>
          <SidebarContent aria-label={navLabel}>
            {navigation.map(renderNavigationGroup)}
            <SidebarGroup className="mt-auto pt-0">
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      type="button"
                      tooltip="Legal"
                      className="h-11 md:h-8"
                      aria-expanded={legalExpanded}
                      aria-controls={legalSubmenuId}
                      onClick={() => {
                        if (!open) setOpen(true);
                        setLegalMenuState({
                          pathname,
                          expanded: !legalExpanded,
                        });
                      }}
                    >
                      <Scale className="h-4 w-4 shrink-0" />
                      <span>Legal</span>
                      <ChevronRight
                        className={`ml-auto h-4 w-4 transition-transform ${
                          legalExpanded ? "rotate-90" : ""
                        } group-data-[collapsible=icon]:hidden`}
                      />
                    </SidebarMenuButton>
                    <SidebarMenuSub
                      id={legalSubmenuId}
                      className={legalExpanded ? "" : "hidden"}
                    >
                      {legalPages.map(([label, path]) => {
                        const href = `${legalHrefPrefix}/${path}`;
                        return (
                          <SidebarMenuSubItem key={path}>
                            <SidebarMenuSubButton
                              asChild
                              className={selectedPage}
                              isActive={pathname === href}
                            >
                              <Link
                                href={href}
                                aria-current={
                                  pathname === href ? "page" : undefined
                                }
                                onClick={() => setOpenMobile(false)}
                              >
                                {label}
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        );
                      })}
                    </SidebarMenuSub>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <UserButton
              disableDefaultLinks={disableDefaultLinks}
              size={isMobile || open ? "default" : "icon"}
              classNames={{
                trigger: {
                  base: "min-w-0 bg-transparent text-sidebar-foreground shadow-none transition-colors hover:bg-sidebar-accent data-[state=open]:bg-sidebar-accent [&>svg]:text-muted-foreground",
                  user: {
                    base: "min-w-0",
                    content: "min-w-0",
                    title: "font-medium",
                    subtitle: "text-muted-foreground opacity-100",
                  },
                },
              }}
            />
          </SidebarFooter>
        </Sidebar>
      </TooltipProvider>
      {redirectToSignIn && <RedirectToSignIn />}
    </>
  );
}
