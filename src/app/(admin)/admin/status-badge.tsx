import { Badge } from "@/components/ui/badge";

const variants: Record<
  string,
  "default" | "secondary" | "outline" | "destructive"
> = {
  Pending: "secondary",
  Processing: "default",
  Ready: "outline",
  Completed: "default",
  Rejected: "destructive",
  Cancelled: "outline",
  Paid: "default",
  Failed: "destructive",
  Refunded: "outline",
  Scheduled: "default",
  Overdue: "destructive",
  "No-show": "destructive",
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge variant={variants[status] ?? "secondary"}>{status}</Badge>;
}
