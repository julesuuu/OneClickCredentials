import { Badge } from "@/components/ui/badge";
import { statusTintStyles } from "@/lib/status-tints";
import { cn } from "@/lib/utils";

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
        statusTintStyles[status] ??
          "border-border bg-muted text-muted-foreground",
      )}
    >
      {label}
    </Badge>
  );
}
