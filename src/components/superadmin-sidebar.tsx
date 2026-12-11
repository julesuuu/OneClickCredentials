"use client";

import { Users } from "lucide-react";
import type { WorkspaceNavGroup } from "@/components/workspace-sidebar";
import { WorkspaceSidebar } from "@/components/workspace-sidebar";

const mainNavigation: WorkspaceNavGroup[] = [
  {
    title: "Workspace",
    items: [
      { title: "Accounts", url: "/superadmin/accounts", icon: Users },
    ],
  },
];

export function SuperadminSidebar() {
  return <WorkspaceSidebar navigation={mainNavigation} />;
}
