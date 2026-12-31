"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { NotificationItem } from "@/components/notifications/notification-item";
import {
  notificationQuery,
  markAsRead,
  markAllAsRead,
  getNotificationUrl,
  type Notification,
} from "@/lib/notifications";

export function NotificationBell({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();

  const queryKey = ["notifications", userId];
  const { data, isLoading, isError, isPlaceholderData } = useQuery({
    ...notificationQuery(userId, open),
    // Keep the badge stable while switching modes, but never reuse a stale list.
    placeholderData: (previous) => previous && { unreadCount: previous.unreadCount },
    gcTime: 0,
  });

  const notifications = data?.notifications;
  const unreadCount = data?.unreadCount ?? 0;
  const badge = unreadCount > 9 ? "9+" : unreadCount;
  const label = unreadCount > 9
    ? `Notifications, ${badge} (${unreadCount} unread)`
    : `Notifications, ${unreadCount} unread`;

  const handleNotificationClick = async (notification: Notification) => {
    setOpen(false);
    router.push(getNotificationUrl(notification));
    if (!notification.isRead) {
      try {
        await markAsRead(notification.id);
        queryClient.invalidateQueries({ queryKey });
      } catch {
        // Silently fail — navigation still works
      }
    }
  };

  const markAll = useMutation({
    mutationFn: markAllAsRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative size-11 sm:size-8"
          aria-label={label}
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] leading-none font-semibold tabular-nums text-white dark:text-background"
            >
              {badge}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label="Notifications"
        className="w-80 max-w-[calc(100vw-1rem)] max-h-(--radix-popover-content-available-height) gap-0 p-0"
        align="end"
        collisionPadding={8}
      >
        <div className="flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b px-3 py-1">
          <h4 className="min-w-0 font-medium">Notifications</h4>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-auto min-h-11 max-w-full px-2 text-xs whitespace-normal"
              disabled={markAll.isPending}
              onClick={() => markAll.mutate()}
            >
              {markAll.isPending ? "Marking as read…" : "Mark all as read"}
            </Button>
          )}
        </div>
        <div className="min-h-0 max-h-[min(12rem,35dvh)] overflow-y-auto overscroll-contain sm:max-h-[300px]">
          {markAll.isError && unreadCount > 0 && (
            <p role="alert" className="px-3 py-2 text-xs text-destructive">
              Couldn’t mark notifications as read. Try again.
            </p>
          )}
          {isLoading || isPlaceholderData ? (
            <div className="p-4 text-center text-muted-foreground text-sm">
              Loading...
            </div>
          ) : isError && !notifications ? (
            <div className="p-4 text-center text-sm text-muted-foreground">
              Could not load notifications.
            </div>
          ) : notifications?.length === 0 ? (
            <div className="p-4 text-center text-muted-foreground text-sm">
              No notifications
            </div>
          ) : (
            <div className="divide-y">
              {notifications?.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onClick={handleNotificationClick}
                />
              ))}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
