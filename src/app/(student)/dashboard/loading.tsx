import { Skeleton } from "@/components/ui/skeleton";

const ROWS = 6;

export default function DashboardLoading() {
  return (
    <div role="status" className="mx-auto w-full max-w-3xl">
      <span className="sr-only">Loading page</span>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-44 max-w-full" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>
      <div className="mt-6 rounded-xl bg-card p-5 ring-1 ring-foreground/10">
        <div className="flex items-center gap-3 border-b border-border/70 pb-4">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-40 max-w-full" />
            <Skeleton className="h-3 w-28 max-w-full" />
          </div>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {Array.from({ length: ROWS }, (_, index) => (
            <div key={index} className="flex flex-col gap-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-4 w-36 max-w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
