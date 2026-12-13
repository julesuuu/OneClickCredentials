import Link from "next/link";
import { ArrowRight, CheckCircle2, type LucideIcon } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type AttentionTone = "warning" | "info" | "success";

export interface AttentionItem {
  key: string;
  label: string;
  description: string;
  count: number;
  href: string;
  icon: LucideIcon;
  tone: AttentionTone;
}

const toneClasses: Record<AttentionTone, string> = {
  warning:
    "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  info: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
  success:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
};

export function NeedsAttention({ items }: { items: AttentionItem[] }) {
  return (
    <Card className="gap-0 pt-3 ring-foreground/[0.06]">
      <CardHeader>
        <CardTitle>Needs attention</CardTitle>
      </CardHeader>
      <CardContent className="pt-2">
        {items.length === 0 ? (
          <div className="flex items-center gap-3 py-4">
            <span className="shrink-0 rounded-full bg-muted p-2.5">
              <CheckCircle2
                className="h-5 w-5 text-muted-foreground"
                aria-hidden="true"
              />
            </span>
            <div>
              <p className="text-base font-semibold">You&apos;re all caught up.</p>
              <p className="text-sm text-muted-foreground">
                No requests, pickups, or payments need you right now.
              </p>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-border/70">
            {items.map((item) => {
              const Icon = item.icon;

              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className="-mx-2 flex min-h-11 items-center gap-4 rounded-lg px-2 py-4 transition-colors hover:bg-muted/40 focus-visible:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                >
                  <span
                    className={cn(
                      "shrink-0 rounded-full p-2.5",
                      toneClasses[item.tone],
                    )}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-semibold">{item.label}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                  <span className="shrink-0 text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
                    {item.count}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
