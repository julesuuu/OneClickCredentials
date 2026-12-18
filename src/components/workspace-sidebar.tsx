"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  RedirectToSignIn,
  SignedIn,
  UserButton,
} from "@daveyplate/better-auth-ui";

export interface WorkspaceNavItem {
  title: string;
  url: string;
  icon: LucideIcon;
  hidden?: boolean;
  disabled?: boolean;
  disabledDescription?: string;
}

export interface WorkspaceNavGroup {
  title: string;
  items: WorkspaceNavItem[];
}

interface WorkspaceSidebarProps {
  navigation: WorkspaceNavGroup[];
  pinnedNavigation?: WorkspaceNavGroup[];
  brandHref?: string;
  activeMatch?: "exact" | "prefix";
  menuItemClassName?: string;
  redirectToSignIn?: boolean;
}

export function WorkspaceSidebar({
  navigation,
  pinnedNavigation,
  brandHref,
  activeMatch = "exact",
  menuItemClassName = "data-[active=true]:font-medium",
  redirectToSignIn = false,
}: WorkspaceSidebarProps) {
  const pathname = usePathname();
  const { state, setOpenMobile } = useSidebar();
  const isCollapsed = state === "collapsed";

  const renderNavigationGroup = (group: WorkspaceNavGroup) => (
    <SidebarGroup key={group.title}>
      <SidebarGroupLabel>{group.title}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {group.items
            .filter((item) => !item.hidden)
            .map((item) => {
              const isActive =
                activeMatch === "prefix"
                  ? pathname === item.url || pathname.startsWith(`${item.url}/`)
                  : pathname === item.url;
              const Icon = item.icon;
              return (
                <SidebarMenuItem key={item.title} className="pb-1">
                  {item.disabled ? (
                    <SidebarMenuButton
                      disabled
                      isActive={isActive}
                      aria-description={item.disabledDescription}
                      className={`min-h-11 sm:h-8 ${menuItemClassName}`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  ) : (
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={item.title}
                      className={`min-h-11 sm:h-8 ${menuItemClassName}`}
                    >
                      <Link
                        href={item.url}
                        aria-current={isActive ? "page" : undefined}
                        onClick={() => setOpenMobile(false)}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  )}
                </SidebarMenuItem>
              );
            })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );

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
      <SignedIn>
        <TooltipProvider delayDuration={0}>
          <Sidebar collapsible="icon" variant="floating">
            <SidebarHeader>
              <SidebarMenu>
                <SidebarMenuItem>
                  {brandHref ? (
                    <SidebarMenuButton size="lg" asChild>
                      <Link
                        href={brandHref}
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
            <SidebarContent>
              {navigation.map(renderNavigationGroup)}
              {pinnedNavigation && (
                <div className="mt-auto">
                  {pinnedNavigation.map(renderNavigationGroup)}
                </div>
              )}
            </SidebarContent>

            <SidebarFooter>
              <UserButton
                size={isCollapsed ? "icon" : "default"}
                classNames={{
                  trigger: {
                    user: {
                      subtitle: "text-primary-foreground opacity-100",
                    },
                  },
                }}
              />
            </SidebarFooter>
          </Sidebar>
        </TooltipProvider>
      </SignedIn>
      {redirectToSignIn && <RedirectToSignIn />}
    </>
  );
}
