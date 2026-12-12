"use client";

import {
  CircleHelp,
  ClipboardList,
  CreditCard,
  Lock,
  Scale,
  ShieldCheck,
} from "lucide-react";
import type { WorkspaceNavGroup } from "@/components/workspace-sidebar";
import { WorkspaceSidebar } from "@/components/workspace-sidebar";

interface AppSidebarProps {
  canRequest: boolean;
}

export function AppSidebar({ canRequest }: AppSidebarProps) {
  const studentNavigation: WorkspaceNavGroup[] = [
    {
      title: "Menu",
      items: [
        {
          title: "New Request",
          url: "/dashboard/requests/new",
          icon: ClipboardList,
          disabled: !canRequest,
          disabledDescription:
            "Complete your profile before requesting documents.",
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
        {
          title: "Help",
          url: "/dashboard/help",
          icon: CircleHelp,
        },
      ],
    },
  ];

  const legalNavigation: WorkspaceNavGroup[] = [
    {
      title: "Legal",
      items: [
        {
          title: "Privacy Policy",
          url: "/dashboard/privacy-policy",
          icon: Lock,
        },
        {
          title: "Terms of Service",
          url: "/dashboard/terms-of-service",
          icon: Scale,
        },
        {
          title: "Data Protection",
          url: "/dashboard/data-protection",
          icon: ShieldCheck,
        },
      ],
    },
  ];

  return (
    <WorkspaceSidebar
      navigation={studentNavigation}
      pinnedNavigation={legalNavigation}
      brandHref="/dashboard"
      activeMatch="prefix"
      menuItemClassName="data-[active=true]:bg-primary/10 data-[active=true]:text-primary-text data-[active=true]:font-medium"
      redirectToSignIn
    />
  );
}
