import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const statusStyles: Record<string, string> = {
  Completed:
    "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  Ready:
    "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  Processing: "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-400",
  Pending:
    "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  Rejected: "border-destructive/25 bg-destructive/10 text-destructive",
  Cancelled: "border-destructive/25 bg-destructive/10 text-destructive",
  Refunded:
    "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-400",
};

export function RequestStatusBadge({
  status,
  label = status,
}: {
  status: string;
  label?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "shrink-0 font-medium",
        statusStyles[status] ?? "border-border bg-muted text-muted-foreground",
      )}
    >
      {label}
    </Badge>
  );
}
