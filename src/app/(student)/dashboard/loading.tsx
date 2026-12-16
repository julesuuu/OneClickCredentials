import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div role="status" className="mx-auto w-full max-w-3xl space-y-5">
      <span className="sr-only">Loading dashboard</span>
      <div className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
        <div className="flex flex-col items-center gap-4 border-b border-border/70 pb-6 text-center sm:flex-row sm:text-left">
          <Skeleton className="size-16 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col items-center gap-2 sm:items-start">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-4 w-40 max-w-full" />
            <Skeleton className="h-5 w-32" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-11 w-28 sm:h-9" />
            <Skeleton className="h-11 w-28 sm:h-9" />
          </div>
        </div>
        <div className="pt-4">
          <div className="flex items-center justify-between border-b border-border/70 pb-3">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-9 w-32" />
          </div>
          <Skeleton className="mt-3 h-20 w-full rounded-lg" />
        </div>
      </div>

      <div className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
        {[0, 1, 2].map((section) => (
          <div key={section} className={section ? "mt-7" : ""}>
            <Skeleton className="h-4 w-36" />
            <div className={`mt-3 grid gap-4 ${section === 0 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
              {Array.from({ length: section === 0 ? 6 : 3 }, (_, index) => (
                <div key={index} className="flex flex-col gap-2">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-4 w-36 max-w-full" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
