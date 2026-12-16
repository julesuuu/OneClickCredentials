import { Skeleton } from "@/components/ui/skeleton";

export default function AdminLoading() {
  return (
    <div className="space-y-4" aria-busy="true">
      <span role="status" className="sr-only">
        Loading dashboard…
      </span>
      <div aria-hidden="true" className="space-y-4">
        <div className="space-y-1">
          <Skeleton className="h-3 w-56 max-w-full" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
          <div className="order-1 lg:col-start-1 lg:row-start-1">
            <Skeleton className="h-64 rounded-xl" />
          </div>
          <Skeleton className="order-2 h-56 rounded-xl lg:col-start-2 lg:row-start-1" />
          <Skeleton className="order-3 h-60 rounded-xl lg:col-start-2 lg:row-start-2" />
          <div className="order-4 lg:col-start-1 lg:row-start-2">
            <Skeleton className="h-[30rem] rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
