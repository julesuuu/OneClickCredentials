import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardHelpLoading() {
  return (
    <div role="status" className="mx-auto max-w-2xl [overflow-wrap:anywhere]">
      <span className="sr-only">Loading help guides</span>
      <div className="flex flex-wrap items-baseline justify-between gap-2 gap-x-5">
        <Skeleton className="h-8 w-64 max-w-full" />
        <Skeleton className="h-9 w-36 rounded-lg" />
      </div>
      <div className="mt-5 border-t">
        {[0, 1, 2, 3, 4].map((guide) => (
          <div
            key={guide}
            className="flex min-h-12 items-center border-b py-3"
          >
            <Skeleton className="h-5 w-[55%] max-w-72" />
            <Skeleton className="ml-auto size-5 shrink-0 rounded-sm" />
          </div>
        ))}
      </div>
    </div>
  );
}
