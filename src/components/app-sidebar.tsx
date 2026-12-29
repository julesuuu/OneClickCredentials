"use client";

import {
  CircleHelp,
  ClipboardList,
  CreditCard,
  KeyRound,
  LayoutDashboard,
} from "lucide-react";
import type { WorkspaceNavGroup } from "@/components/workspace-sidebar";
import { WorkspaceSidebar } from "@/components/workspace-sidebar";
import { InstallApp } from "@/components/install-app";

interface AppSidebarProps {
  canRequest: boolean;
  transactionCount: number;
}

export function AppSidebar({
  canRequest,
  transactionCount,
}: AppSidebarProps) {
  const navigation: WorkspaceNavGroup[] = [
    {
      title: "Workspace",
      items: [
        {
          title: "Dashboard",
          url: "/dashboard",
          icon: LayoutDashboard,
          match: "exact",
        },
        {
          title: "Request",
          url: "/dashboard/requests/new",
          icon: ClipboardList,
          disabled: !canRequest,
          disabledHref: "/dashboard",
          disabledDescription: "Complete your profile first",
        },
        {
          title: "Transactions",
          url: "/dashboard/transactions",
          icon: CreditCard,
          badge: transactionCount,
          badgeAriaLabel: `${transactionCount} ${transactionCount === 1 ? "request needs" : "requests need"} attention`,
        },
      ],
    },
    {
      title: "Account",
      actions: <InstallApp />,
      items: [
        {
          title: "Security",
          url: "/dashboard/security",
          icon: KeyRound,
        },
        {
          title: "Help",
          url: "/dashboard/help",
          icon: CircleHelp,
        },
      ],
    },
  ];

  return (
    <WorkspaceSidebar
      navigation={navigation}
      navLabel="Student workspace"
      legalHrefPrefix="/dashboard"
      brandHref="/dashboard"
      activeMatch="prefix"
      redirectToSignIn
      disableDefaultLinks
    />
  );
}
