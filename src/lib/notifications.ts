import type { Notification as PrismaNotification } from "@/generated/prisma/client";

export type Notification = Pick<
  PrismaNotification,
  "id" | "title" | "message" | "isRead" | "type" | "relatedEntityId" | "relatedEntityType" | "createdAt"
>;

export interface NotificationFeed {
  notifications: Notification[];
  unreadCount: number;
}

export async function fetchNotifications(): Promise<NotificationFeed> {
  const res = await fetch("/api/notifications");
  if (!res.ok) throw new Error(`Failed to fetch notifications (${res.status})`);
  return res.json() as Promise<NotificationFeed>;
}

export async function markAsRead(id: string): Promise<void> {
  const res = await fetch(`/api/notifications/${id}`, { method: "PATCH" });
  if (!res.ok) throw new Error("Failed to mark notification as read");
}

export async function markAllAsRead(): Promise<void> {
  const res = await fetch("/api/notifications/read-all", { method: "PATCH" });
  if (!res.ok) throw new Error("Failed to mark all notifications as read");
}

export function getNotificationUrl(
  notification: Pick<Notification, "relatedEntityType" | "relatedEntityId" | "type">,
): string {
  const tracker = "/dashboard/transactions";
  switch (notification.relatedEntityType) {
    case "document_request":
      return notification.relatedEntityId
        ? `${tracker}#application-${encodeURIComponent(notification.relatedEntityId)}`
        : tracker;
    case "payment":
    case "appointment":
      return tracker;
  }
  if (["PROCESSING", "READY", "COMPLETED"].includes(notification.type)) {
    return tracker;
  }
  return "/dashboard";
}
