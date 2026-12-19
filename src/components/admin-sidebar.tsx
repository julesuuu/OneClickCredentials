"use client";

import {
  Calendar,
  CalendarCog,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Users,
} from "lucide-react";
import type { WorkspaceNavGroup } from "@/components/workspace-sidebar";
import { WorkspaceSidebar } from "@/components/workspace-sidebar";

interface AdminSidebarProps {
  pendingRequestsCount: number;
  todaysAppointmentsCount: number;
}

export function AdminSidebar({
  pendingRequestsCount,
  todaysAppointmentsCount,
}: AdminSidebarProps) {
  const navigation: WorkspaceNavGroup[] = [
    {
      title: "Workspace",
      items: [
        { title: "Dashboard", url: "/admin", icon: LayoutDashboard },
        {
          title: "Requests",
          url: "/admin/requests",
          icon: ClipboardList,
          iconClassName: "text-orange-500",
          badge: pendingRequestsCount,
          badgeClassName: "bg-orange-500 text-white",
        },
        {
          title: "Appointments",
          url: "/admin/appointments",
          icon: Calendar,
          iconClassName: "text-orange-500",
          badge: todaysAppointmentsCount,
          badgeClassName: "bg-orange-500 text-white",
        },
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

  return (
    <WorkspaceSidebar
      navigation={navigation}
      navLabel="Admin workspace"
      legalHrefPrefix="/admin"
      brandHref="/admin"
    />
  );
}
