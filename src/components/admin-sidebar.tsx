"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  FileText,
  Calendar,
  CalendarCog,
  Lock,
  Scale,
  ShieldCheck,
  Users,
} from "lucide-react";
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
import { SignedIn, UserButton } from "@daveyplate/better-auth-ui";

const mainNavigation = [
  {
    title: "Workspace",
    items: [
      { title: "Dashboard", url: "/admin", icon: LayoutDashboard },
      { title: "Requests", url: "/admin/requests", icon: ClipboardList },
      { title: "Appointments", url: "/admin/appointments", icon: Calendar },
    ],
  },
  {
    title: "Setup",
    items: [
      { title: "Accounts", url: "/admin/accounts", icon: Users },
      {
        title: "Document types",
        url: "/admin/document-types",
        icon: FileText,
      },
      {
        title: "Pickup dates",
        url: "/admin/availability",
        icon: CalendarCog,
      },
    ],
  },
];

const policiesNavigation = [
  {
    title: "Policies",
    items: [
      { title: "Privacy Policy", url: "/privacy-policy", icon: Lock },
      { title: "Terms of Service", url: "/terms-of-service", icon: Scale },
      { title: "Data Protection", url: "/data-protection", icon: ShieldCheck },
    ],
  },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const { state, setOpenMobile } = useSidebar();
  const isCollapsed = state === "collapsed";

  const renderNavigationGroup = (
    group:
      | (typeof mainNavigation)[number]
      | (typeof policiesNavigation)[number],
  ) => (
    <SidebarGroup key={group.title}>
      <SidebarGroupLabel>{group.title}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {group.items.map((item) => {
            const isActive = pathname === item.url;
            return (
              <SidebarMenuItem key={item.title} className="pb-1">
                <SidebarMenuButton
                  asChild
                  isActive={isActive}
                  tooltip={item.title}
                  className="min-h-11 sm:h-8"
                >
                  <Link href={item.url} onClick={() => setOpenMobile(false)}>
                    <item.icon className="h-4 w-4" />
                    <span>{item.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );

  return (
    <>
      <SignedIn>
        <TooltipProvider delayDuration={0}>
          <Sidebar collapsible="icon" variant="floating">
            <SidebarHeader>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton size="lg">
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
                      <span className="truncate font-semibold">
                        OneClick Credentials
                      </span>
                    </div>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarHeader>
            <SidebarContent>
              {mainNavigation.map(renderNavigationGroup)}
              <div className="mt-auto">
                {policiesNavigation.map(renderNavigationGroup)}
              </div>
            </SidebarContent>

            <SidebarFooter>
              <UserButton size={isCollapsed ? "icon" : "default"} />
            </SidebarFooter>
          </Sidebar>
        </TooltipProvider>
      </SignedIn>
    </>
  );
}
