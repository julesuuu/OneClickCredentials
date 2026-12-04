import type { Notification as PrismaNotification } from "@/generated/prisma/client";

export type Notification = Pick<
  PrismaNotification,
  "id" | "title" | "message" | "isRead" | "type" | "relatedEntityId" | "relatedEntityType" | "createdAt"
>;

export async function fetchNotifications(): Promise<Notification[]> {
  const res = await fetch("/api/notifications");
  if (!res.ok) throw new Error(`Failed to fetch notifications (${res.status})`);
  return res.json() as Promise<Notification[]>;
}

export async function markAsRead(id: string): Promise<void> {
  const res = await fetch(`/api/notifications/${id}`, { method: "PATCH" });
  if (!res.ok) throw new Error("Failed to mark notification as read");
}

export async function markAllAsRead(): Promise<void> {
  const res = await fetch("/api/notifications/read-all", { method: "PATCH" });
  if (!res.ok) throw new Error("Failed to mark all notifications as read");
}

export function getNotificationUrl(notification: Pick<Notification, "relatedEntityType" | "type">): string {
  if (notification.relatedEntityType === "payment") {
    return "/dashboard/transactions";
  }
  if (notification.relatedEntityType === "document_request") {
    return "/dashboard/applications";
  }
  if (notification.relatedEntityType === "verification") {
    return "/dashboard/verification";
  }
  if (notification.relatedEntityType === "appointment") {
    return "/dashboard/transactions";
  }
  if (["PROCESSING", "READY", "COMPLETED"].includes(notification.type)) {
    return "/dashboard/applications";
  }
  return "/dashboard/verification";
}
