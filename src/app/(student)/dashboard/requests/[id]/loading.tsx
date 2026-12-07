import { Skeleton } from "@/components/ui/skeleton";

export default function RequestLoading() {
  return (
    <div role="status" className="mx-auto flex max-w-4xl flex-col gap-4">
      <span className="sr-only">Loading request details</span>
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-5">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-1/2" />
        <div className="grid grid-cols-3 gap-3">
          {[0, 1, 2].map((step) => (
            <Skeleton key={step} className="h-9" />
          ))}
        </div>
      </div>
      <Skeleton className="h-52 rounded-xl" />
    </div>
  );
}
