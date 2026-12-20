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
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b pb-2.5">
        <h2 className="flex min-w-0 items-center gap-2 text-base font-semibold">
          <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          {title}
        </h2>
        {action}
      </div>
      <dl className="grid grid-cols-1 gap-x-8 gap-y-4 @lg:grid-cols-2">
        {rows.map((row) => (
          <div
            key={row.label}
            className={row.fullWidth ? "col-span-full" : "min-w-0"}
          >
            <dt className="text-sm font-medium text-muted-foreground">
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
