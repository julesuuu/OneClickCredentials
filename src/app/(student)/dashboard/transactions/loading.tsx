import { Skeleton } from "@/components/ui/skeleton";

export default function TransactionsLoading() {
  return (
    <div role="status" className="mx-auto flex max-w-3xl flex-col gap-6">
      <span className="sr-only">Loading transactions</span>
      <Skeleton className="h-8 w-44" />
      {[0, 1].map((row) => (
        <div
          key={row}
          className="flex flex-col gap-4 rounded-xl border bg-card p-5"
        >
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-3 w-2/3" />
          <Skeleton className="h-16 w-full" />
        </div>
      ))}
    </div>
  );
}
