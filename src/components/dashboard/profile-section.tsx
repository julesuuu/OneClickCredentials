import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface InfoRow {
  label: string;
  value: string | null;
  fullWidth?: boolean;
  optional?: boolean;
  /** Reference numbers, phone numbers, and dates: mono + tabular figures. */
  mono?: boolean;
}

interface ProfileSectionProps {
  title: string;
  icon: LucideIcon;
  rows: InfoRow[];
  action?: ReactNode;
}

export function ProfileSection({
  title,
  icon: Icon,
  rows,
  action,
}: ProfileSectionProps) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3 border-b border-border/70 pb-2">
        <h2 className="flex min-w-0 items-center gap-2 text-xs font-semibold tracking-wider uppercase text-muted-foreground">
          <Icon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
          {title}
        </h2>
        {action}
      </div>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 @lg:grid-cols-2">
        {rows.map((row) => (
          <div
            key={row.label}
            className={row.fullWidth ? "col-span-full" : "min-w-0"}
          >
            <dt className="text-xs font-medium text-muted-foreground">
              {row.label}
              {row.optional && (
                <span className="ml-1 font-normal"> (optional)</span>
              )}
            </dt>
            <dd
              className={cn(
                "mt-0.5 wrap-anywhere text-sm",
                row.value
                  ? "font-medium text-foreground"
                  : "font-normal text-muted-foreground",
                row.mono && row.value && "font-mono tabular-nums",
              )}
            >
              {row.value || "Not provided"}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
