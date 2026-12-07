"use client";

import { format, isToday } from "date-fns";
import type { Notification } from "@/lib/notifications";
import { cn } from "@/lib/utils";

interface NotificationItemProps {
  notification: Notification;
  onClick: (notification: Notification) => void;
}

export function NotificationItem({
  notification,
  onClick,
}: NotificationItemProps) {
  const createdAt = new Date(notification.createdAt);

  return (
    <button
      type="button"
      onClick={() => onClick(notification)}
      className="grid min-h-11 w-full grid-cols-[0.375rem_minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-0.5 px-3 py-2 text-left hover:bg-muted/50 focus-visible:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
      <span
        aria-hidden
        className={cn(
          "size-1.5 self-center rounded-full",
          !notification.isRead && "bg-primary",
        )}
      />
      <span
        className={cn(
          "wrap-anywhere text-sm leading-snug",
          notification.isRead ? "text-muted-foreground" : "font-semibold",
        )}
      >
        {!notification.isRead && <span className="sr-only">Unread: </span>}
        {notification.title}
      </span>
      <time
        dateTime={createdAt.toISOString()}
        title={format(createdAt, "PPpp")}
        className="text-xs tabular-nums text-muted-foreground"
      >
        {format(createdAt, isToday(createdAt) ? "p" : "MMM d")}
      </time>
      <span className="col-start-2 col-end-4 truncate text-xs text-muted-foreground sm:line-clamp-2 sm:whitespace-normal">
        {notification.message}
      </span>
    </button>
  );
}
