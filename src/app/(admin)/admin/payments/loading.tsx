import { Skeleton } from "@/components/ui/skeleton";

export default function AdminPaymentsLoading() {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Skeleton className="h-9 w-44" />
          <Skeleton className="h-4 w-72 mt-2" />
        </div>
        <Skeleton className="h-10 w-28" />
      </div>
      <div className="flex gap-4 border-b sm:gap-6">
        <Skeleton className="h-11 w-28" />
        <Skeleton className="h-11 w-36" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Skeleton className="h-10 w-full sm:max-w-md sm:flex-[1_1_18rem]" />
        <Skeleton className="h-10 w-40" />
      </div>
      <div className="divide-y rounded-lg border bg-card">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="p-4">
            <Skeleton className="h-6 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
