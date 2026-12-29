import type { Notification as PrismaNotification } from "@/generated/prisma/client";

export type Notification = Pick<
  PrismaNotification,
  "id" | "title" | "message" | "isRead" | "type" | "relatedEntityId" | "relatedEntityType" | "createdAt"
>;

export interface NotificationFeed {
  notifications?: Notification[];
  unreadCount: number;
}

export function notificationQuery(userId: string, open: boolean) {
  return {
    queryKey: ["notifications", userId, open ? "feed" : "count"],
    queryFn: () => fetchNotifications(!open),
    refetchInterval: open ? 30_000 : 120_000,
  };
}

export async function fetchNotifications(countOnly = false): Promise<NotificationFeed> {
  const res = await fetch(countOnly ? "/api/notifications?countOnly=1" : "/api/notifications");
  if (!res.ok) throw new Error(`Failed to fetch notifications (${res.status})`);
  return res.json();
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
  notification: Pick<Notification, "relatedEntityType" | "type">,
): string {
  const tracker = "/dashboard/transactions";
  switch (notification.relatedEntityType) {
    case "document_request":
    case "payment":
    case "appointment":
      return tracker;
  }
  if (["PROCESSING", "READY", "COMPLETED"].includes(notification.type)) {
    return tracker;
  }
  return "/dashboard";
}
