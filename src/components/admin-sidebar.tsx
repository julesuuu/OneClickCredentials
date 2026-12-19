"use client";

import {
  Calendar,
  CalendarCog,
  ClipboardList,
  CreditCard,
  FileText,
  LayoutDashboard,
  Users,
} from "lucide-react";
import type { WorkspaceNavGroup } from "@/components/workspace-sidebar";
import { WorkspaceSidebar } from "@/components/workspace-sidebar";

interface AdminSidebarProps {
  pendingRequestsCount: number;
  pendingPaymentsCount: number;
  todaysAppointmentsCount: number;
}

const countStyle = "right-2 -mt-0.5 min-w-6 px-1.5";

export function AdminSidebar({
  pendingRequestsCount,
  pendingPaymentsCount,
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
          badge: pendingRequestsCount,
          badgeAriaLabel: `${pendingRequestsCount} pending ${pendingRequestsCount === 1 ? "request" : "requests"}`,
          badgeClassName: countStyle,
        },
        {
          title: "Payments",
          url: "/admin/payments",
          icon: CreditCard,
          badge: pendingPaymentsCount,
          badgeAriaLabel: `${pendingPaymentsCount} ${pendingPaymentsCount === 1 ? "payment needs" : "payments need"} review`,
          badgeClassName: countStyle,
        },
        {
          title: "Appointments",
          url: "/admin/appointments",
          icon: Calendar,
          badge: todaysAppointmentsCount,
          badgeAriaLabel: `${todaysAppointmentsCount} ${todaysAppointmentsCount === 1 ? "appointment" : "appointments"} today`,
          badgeClassName: countStyle,
        },
      ],
    },
    {
      title: "Setup",
      items: [
        { title: "Accounts", url: "/admin/accounts", icon: Users },
        {
          title: "Documents",
          url: "/admin/document-types",
          icon: FileText,
        },
        {
          title: "Availability",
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
