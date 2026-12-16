import { Skeleton } from "@/components/ui/skeleton";

export default function NewRequestLoading() {
  return (
    <div role="status" className="mx-auto max-w-3xl space-y-6">
      <span className="sr-only">Loading new request form</span>
      <div>
        <Skeleton className="h-8 w-40 max-w-full" />
        <Skeleton className="mt-2 h-4 w-72 max-w-full" />
      </div>
      <div className="rounded-xl border border-border/70 bg-card p-4">
        <Skeleton className="h-5 w-32" />
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="rounded-lg border border-border/70 p-4">
              <Skeleton className="h-5 w-44 max-w-full" />
              <Skeleton className="mt-3 h-3 w-56 max-w-full" />
              <Skeleton className="mt-4 h-px w-full" />
              <Skeleton className="mt-3 h-5 w-20" />
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        <Skeleton className="h-11 w-full rounded-lg sm:h-10 sm:w-24" />
        <Skeleton className="h-11 w-full rounded-lg sm:h-10 sm:flex-1" />
      </div>
    </div>
  );
}
