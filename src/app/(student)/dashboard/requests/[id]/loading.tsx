import { Skeleton } from "@/components/ui/skeleton";

export default function RequestLoading() {
  return (
    <div role="status" className="mx-auto flex w-full max-w-4xl flex-col gap-3 sm:gap-4">
      <span className="sr-only">Loading request details</span>
      <div className="shrink-0 rounded-xl border border-border/70 bg-card p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4">
          <div className="space-y-2">
            <Skeleton className="h-5 w-36 max-w-full" />
            <Skeleton className="h-4 w-52 max-w-full" />
            <Skeleton className="h-3 w-28 max-w-full" />
          </div>
          <div className="space-y-2 text-right">
            <Skeleton className="h-3 w-12 ml-auto" />
            <Skeleton className="h-6 w-24" />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 items-start gap-2">
          {[0, 1, 2].map((step) => (
            <div key={step} className="flex flex-col items-center gap-2">
              <Skeleton className="size-6 rounded-full" />
              <Skeleton className="h-3 w-16 max-w-full" />
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-xl border border-border/70 bg-card p-4">
        <Skeleton className="h-5 w-32" />
        <div className="mt-4 divide-y divide-border/70 rounded-lg border border-border/70">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="flex items-center justify-between gap-4 px-4 py-3">
              <Skeleton className="h-4 w-44 max-w-[65%]" />
              <Skeleton className="h-4 w-16" />
            </div>
          ))}
        </div>
        <Skeleton className="mt-4 h-20 w-full rounded-lg" />
      </div>
    </div>
  );
}
