import { Skeleton } from "@/components/ui/skeleton";

const CARDS = 3;

export default function TransactionsLoading() {
  return (
    <div role="status" className="mx-auto w-full max-w-3xl">
      <span className="sr-only">Loading transactions</span>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-40 max-w-full" />
          <Skeleton className="h-4 w-64 max-w-full" />
        </div>
        <Skeleton className="h-11 w-32 rounded-lg sm:h-9" />
      </div>
      <div className="mt-6 flex flex-col gap-4">
        {Array.from({ length: CARDS }, (_, index) => (
          <div
            key={index}
            className="rounded-xl bg-card p-4 ring-1 ring-foreground/10"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton className="h-5 w-52 max-w-full" />
                <Skeleton className="h-3 w-40 max-w-full" />
              </div>
              <Skeleton className="h-5 w-20 shrink-0 rounded-full" />
            </div>
            <Skeleton className="mt-4 h-2 w-full rounded-full" />
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Skeleton className="h-12 rounded-lg" />
              <Skeleton className="h-12 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
