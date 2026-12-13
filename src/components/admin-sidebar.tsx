"use client";

import {
  LayoutDashboard,
  ClipboardList,
  Cookie,
  FileText,
  Calendar,
  CalendarCog,
  Lock,
  Scale,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { WorkspaceNavGroup } from "@/components/workspace-sidebar";
import { WorkspaceSidebar } from "@/components/workspace-sidebar";

const mainNavigation: WorkspaceNavGroup[] = [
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

const policiesNavigation: WorkspaceNavGroup[] = [
  {
    title: "Policies",
    items: [
      { title: "Privacy Policy", url: "/admin/privacy-policy", icon: Lock },
      {
        title: "Terms of Service",
        url: "/admin/terms-of-service",
        icon: Scale,
      },
      {
        title: "Data Protection",
        url: "/admin/data-protection",
        icon: ShieldCheck,
      },
      {
        title: "Cookie Policy",
        url: "/admin/cookies",
        icon: Cookie,
      },
    ],
  },
];

export function AdminSidebar() {
  return (
    <WorkspaceSidebar
      navigation={mainNavigation}
      pinnedNavigation={policiesNavigation}
    />
  );
}
