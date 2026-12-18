import Link from "next/link";
import { format, formatDistanceToNow } from "date-fns";
import { Inbox } from "lucide-react";
import { Suspense } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  AdminActivityItem,
  AdminActivityType,
} from "./activity";
import { StatusBadge } from "./status-badge";

const typeConfig: Record<AdminActivityType, { label: string }> = {
  request: { label: "Request" },
  payment: { label: "Payment" },
  appointment: { label: "Appointment" },
  student: { label: "Student" },
};

export function AdminActivityFeed({ items }: { items: AdminActivityItem[] }) {
  return (
    <Card className="gap-0 pt-3">
      <CardHeader>
        <CardTitle as="h2">Recent activity</CardTitle>
      </CardHeader>
      <CardContent className="px-0 pt-2">
        {items.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <Inbox
              className="mx-auto mb-3 h-10 w-10 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="text-sm text-muted-foreground">
              No recent activity yet.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {items.map((item) => {
              const config = typeConfig[item.type];
              const timestamp = new Date(item.timestamp);

              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors even:bg-foreground/4 hover:bg-foreground/8 focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset focus-visible:outline-none"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium tabular-nums [overflow-wrap:anywhere]">
                      {item.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {config.label} • {item.description}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      <time
                        dateTime={timestamp.toISOString()}
                        title={format(timestamp, "PPpp")}
                      >
                        <span className="sm:hidden">
                          {format(timestamp, "PPpp")}
                        </span>
                        <span className="hidden sm:inline">
                          {format(timestamp, "MMM d, h:mm a")} ·{" "}
                          {formatDistanceToNow(timestamp, {
                            addSuffix: true,
                          })}
                        </span>
                      </time>
                    </p>
                  </div>
                  <StatusBadge status={item.status} />
                </Link>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function AdminActivityFeedSkeleton() {
  return (
    <div>
      <p role="status" className="sr-only">
        Loading recent activity…
      </p>
      <Card className="gap-0 pt-3" aria-busy="true">
        <CardHeader>
          <CardTitle as="h2">Recent activity</CardTitle>
        </CardHeader>
        <CardContent className="px-0 pt-2">
          <div aria-hidden="true" className="divide-y divide-border">
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/5" />
                  <Skeleton className="h-3 w-3/5" />
                </div>
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

async function AdminActivityContent({
  activity,
}: {
  activity: Promise<AdminActivityItem[]>;
}) {
  return <AdminActivityFeed items={await activity} />;
}

export function AdminActivitySection({
  activity,
}: {
  activity: Promise<AdminActivityItem[]>;
}) {
  return (
    <Suspense fallback={<AdminActivityFeedSkeleton />}>
      <AdminActivityContent activity={activity} />
    </Suspense>
  );
}
