import { Skeleton } from "@/components/ui/skeleton";

export default function AccountViewLoading() {
  return (
    <div role="status" className="mx-auto w-full max-w-2xl space-y-5">
      <span className="sr-only">Loading account settings</span>
      <div>
        <Skeleton className="h-7 w-48 max-w-full" />
        <Skeleton className="mt-2 h-4 w-72 max-w-full" />
      </div>
      <div className="space-y-4 rounded-xl border border-border/70 bg-card p-5">
        {[0, 1, 2].map((row) => (
          <div key={row} className="space-y-2">
            <Skeleton className="h-4 w-36 max-w-full" />
            <Skeleton className="h-10 w-full rounded-md" />
          </div>
        ))}
        <Skeleton className="h-10 w-32 rounded-lg" />
      </div>
    </div>
  );
}
