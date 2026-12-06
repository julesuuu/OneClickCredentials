import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface InfoRow {
  label: string;
  value: string | null;
  fullWidth?: boolean;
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
    <section className="flex flex-col gap-4">
      <h2 className="flex items-center gap-2 border-b pb-2 font-semibold">
        <Icon aria-hidden="true" className="size-4 text-muted-foreground" />
        {title}
      </h2>
      <dl
        className={
          columns === 3
            ? "grid gap-4 sm:grid-cols-3"
            : "grid gap-4 sm:grid-cols-2"
        }
      >
        {rows.map((row) => (
          <div
            key={row.label}
            className={row.fullWidth ? "col-span-full" : "min-w-0"}
          >
            <dt className="text-sm text-muted-foreground">{row.label}</dt>
            <dd
              className={cn(
                "wrap-anywhere font-medium uppercase",
                !row.value && "font-normal text-muted-foreground",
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
