import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div role="status" className="mx-auto w-full max-w-3xl">
      <span className="sr-only">Loading dashboard</span>
      <div className="rounded-xl bg-card p-6 ring-1 ring-foreground/10">
        <div className="flex flex-col items-center gap-4 border-b border-border/70 pb-6 sm:flex-row">
          <Skeleton className="size-16 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="mx-auto h-6 w-48 sm:mx-0" />
            <Skeleton className="mx-auto h-4 w-56 sm:mx-0" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-9 w-28 rounded-lg" />
            <Skeleton className="hidden h-9 w-24 rounded-lg md:block" />
          </div>
        </div>
        <div className="mt-6 space-y-7">
          <div className="space-y-3">
            <Skeleton className="h-4 w-40" />
            <div className="grid gap-4 sm:grid-cols-3">
              <Skeleton className="h-10 rounded-md" />
              <Skeleton className="h-10 rounded-md" />
              <Skeleton className="h-10 rounded-md" />
            </div>
          </div>
          <div className="space-y-3">
            <Skeleton className="h-4 w-32" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-10 rounded-md sm:col-span-2" />
              <Skeleton className="h-10 rounded-md" />
              <Skeleton className="h-10 rounded-md" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
