import { Skeleton } from "@/components/ui/skeleton";

export function DashboardCardsSkeleton() {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]" aria-busy="true">
      <span className="sr-only" role="status">Loading dashboard cards…</span>
      <Skeleton className="h-64 rounded-xl" />
      <Skeleton className="h-56 rounded-xl" />
      <Skeleton className="h-[30rem] rounded-xl" />
      <Skeleton className="h-60 rounded-xl" />
    </div>
  );
}
