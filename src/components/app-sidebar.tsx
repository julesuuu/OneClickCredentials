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

interface AppSidebarProps {
  canRequest: boolean;
  readyCount: number;
  paymentDueCount: number;
}

export function AppSidebar({
  canRequest,
  readyCount,
  paymentDueCount,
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
          iconClassName: "text-orange-500",
          badge: readyCount,
          badgeAriaLabel: `${readyCount} requests ready for pickup`,
          badgeClassName: "bg-orange-500 text-white",
          subtext:
            paymentDueCount > 0
              ? `${paymentDueCount} payments due`
              : undefined,
        },
      ],
    },
    {
      title: "Account",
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
    />
  );
}
