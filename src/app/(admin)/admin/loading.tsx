import { Skeleton } from "@/components/ui/skeleton";
import { DashboardCardsSkeleton } from "./dashboard-cards-skeleton";

export default function AdminLoading() {
  return (
    <div className="space-y-4" aria-busy="true">
      <span role="status" className="sr-only">
        Loading dashboard…
      </span>
      <div aria-hidden="true" className="space-y-4">
        <Skeleton className="h-11 w-full" />
        <DashboardCardsSkeleton />
      </div>
    </div>
  );
}
