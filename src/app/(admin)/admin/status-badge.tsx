import { Badge } from "@/components/ui/badge";
import { statusTintStyles } from "@/lib/status-tints";
import { cn } from "@/lib/utils";

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "shrink-0 font-medium",
        status === "Cancelled"
          ? "border-border bg-secondary text-muted-foreground"
          : statusTintStyles[status] ?? "border-border bg-muted text-muted-foreground",
      )}
    >
      {status}
    </Badge>
  );
}
