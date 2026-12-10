"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  CreditCard,
  Lock,
  Scale,
  ShieldCheck,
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
import {
  RedirectToSignIn,
  SignedIn,
  UserButton,
} from "@daveyplate/better-auth-ui";

const studentNavigation = [
  {
    title: "Menu",
    items: [
      {
        title: "New Request",
        url: "/dashboard/requests/new",
        icon: ClipboardList,
      },
      {
        title: "Transactions",
        url: "/dashboard/transactions",
        icon: CreditCard,
      },
      {
        title: "Security",
        url: "/dashboard/security",
        icon: ShieldCheck,
      },
    ],
  },
];

const legalNavigation = [
  {
    title: "Legal",
    items: [
      {
        title: "Privacy Policy",
        url: "/privacy-policy",
        icon: Lock,
      },
      {
        title: "Terms of Service",
        url: "/terms-of-service",
        icon: Scale,
      },
      {
        title: "Data Protection",
        url: "/data-protection",
        icon: ShieldCheck,
      },
    ],
  },
];

interface AppSidebarProps {
  canRequest: boolean;
}

export function AppSidebar({ canRequest }: AppSidebarProps) {
  const pathname = usePathname();
  const { state, setOpenMobile } = useSidebar();
  const isCollapsed = state === "collapsed";

  return (
    <>
      <SignedIn>
        <Sidebar collapsible="icon" variant="floating">
          <SidebarHeader>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton size="lg" asChild>
                  <Link href="/dashboard" onClick={() => setOpenMobile(false)}>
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
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarHeader>
          <SidebarContent>
            {studentNavigation.map((group) => (
              <SidebarGroup key={group.title}>
                <SidebarGroupLabel>{group.title}</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {group.items
                      .filter((item) => canRequest || item.title !== "New Request")
                      .map((item) => {
                        const isActive =
                          pathname === item.url ||
                          pathname.startsWith(`${item.url}/`);
                        return (
                        <SidebarMenuItem key={item.title}>
                          <SidebarMenuButton
                            asChild
                            isActive={isActive}
                            className="h-9 data-[active=true]:bg-primary/10 data-[active=true]:text-primary-text data-[active=true]:font-medium"
                          >
                            <Link
                              href={item.url}
                              onClick={() => setOpenMobile(false)}
                            >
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
            ))}

            <div className="mt-auto">
              {legalNavigation.map((group) => (
                <SidebarGroup key={group.title}>
                  <SidebarGroupLabel>{group.title}</SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {group.items.map((item) => {
                        const isActive = pathname === item.url;
                        return (
                          <SidebarMenuItem key={item.title} className="pb-1">
                            <SidebarMenuButton asChild isActive={isActive}>
                              <Link href={item.url}>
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
              ))}
            </div>
          </SidebarContent>

          <SidebarFooter>
            <UserButton size={isCollapsed ? "icon" : "default"} />
          </SidebarFooter>
        </Sidebar>
      </SignedIn>
      <RedirectToSignIn />
    </>
  );
}
