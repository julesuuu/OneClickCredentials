import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface InfoRow {
  label: string;
  value: string | null;
  fullWidth?: boolean;
  /** Reference numbers, phone numbers, and dates: mono + tabular figures. */
  mono?: boolean;
}

interface ProfileSectionProps {
  title: string;
  icon: LucideIcon;
  rows: InfoRow[];
  columns?: 2 | 3;
}

export function ProfileSection({
  title,
  icon: Icon,
  rows,
  columns = 2,
}: ProfileSectionProps) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 border-b border-border/70 pb-2 text-xs font-semibold tracking-wider uppercase text-muted-foreground">
        <Icon aria-hidden="true" className="size-3.5 text-muted-foreground" />
        {title}
      </h2>
      <dl
        className={
          columns === 3
            ? "grid gap-x-6 gap-y-4 sm:grid-cols-3"
            : "grid gap-x-6 gap-y-4 sm:grid-cols-2"
        }
      >
        {rows.map((row) => (
          <div
            key={row.label}
            className={row.fullWidth ? "col-span-full" : "min-w-0"}
          >
            <dt className="text-xs font-medium text-muted-foreground">
              {row.label}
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
