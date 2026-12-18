import Link from "next/link";
import { ArrowRight, CheckCircle2, type LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

// The --tone-* custom properties switch under .dark, so no per-theme
// duplicate classes are needed.
const toneClasses: Record<AttentionTone, string> = {
  warning: "bg-[var(--tone-warning-bg)] text-[var(--tone-warning-text)]",
  info: "bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]",
  success: "bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]",
};

const toneTextClasses: Record<AttentionTone, string> = {
  warning: "text-[var(--tone-warning-text)]",
  info: "text-[var(--tone-info-text)]",
  success: "text-[var(--tone-success-text)]",
};

const toneSurfaceStyles: Record<AttentionTone, React.CSSProperties> = {
  warning: {
    backgroundColor:
      "color-mix(in oklab, var(--tone-warning-bg) 42%, var(--card))",
  },
  info: {
    backgroundColor:
      "color-mix(in oklab, var(--tone-info-bg) 42%, var(--card))",
  },
  success: {
    backgroundColor:
      "color-mix(in oklab, var(--tone-success-bg) 42%, var(--card))",
  },
};

export function NeedsAttention({ items }: { items: AttentionItem[] }) {
  return (
    <Card className="gap-0 pt-3">
      <CardHeader>
        <CardTitle as="h2">Needs attention</CardTitle>
      </CardHeader>
      <CardContent className="pt-2">
        {items.length === 0 ? (
          <div className="flex items-center gap-3 py-4">
            <span className="shrink-0 rounded-full bg-[var(--tone-success-bg)] p-2.5">
              <CheckCircle2
                className="h-5 w-5 text-[var(--tone-success-text)]"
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
          <div className="divide-y divide-border">
            {items.map((item) => {
              const Icon = item.icon;

              return (
                <Link
                  key={item.key}
                  href={item.href}
                  style={toneSurfaceStyles[item.tone]}
                  className="-mx-2 flex min-h-11 items-center gap-4 rounded-lg px-2 py-4 transition-[filter] hover:brightness-[0.97] focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none"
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
                    <p
                      className={cn(
                        "mt-0.5 text-sm",
                        toneTextClasses[item.tone],
                      )}
                    >
                      {item.description}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl",
                      toneTextClasses[item.tone],
                    )}
                  >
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
