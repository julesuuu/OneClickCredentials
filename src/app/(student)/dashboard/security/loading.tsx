import { Skeleton } from "@/components/ui/skeleton";

export default function SecurityLoading() {
  return (
    <div role="status" className="mx-auto w-full max-w-3xl space-y-5">
      <span className="sr-only">Loading security settings</span>
      <div>
        <Skeleton className="h-8 w-32 max-w-full" />
        <Skeleton className="mt-2 h-4 w-72 max-w-full" />
      </div>
      <div className="flex w-full flex-col gap-5">
        {[0, 1, 2].map((card) => (
          <div
            key={card}
            className="rounded-xl border border-border/70 bg-card"
          >
            <div className="border-b border-border/70 p-5">
              <Skeleton className="h-5 w-44 max-w-full" />
              <Skeleton className="mt-2 h-4 w-64 max-w-full" />
            </div>
            <div className="space-y-4 p-5">
              {[0, 1].map((field) => (
                <div key={field} className="space-y-2">
                  <Skeleton className="h-3 w-28" />
                  <Skeleton className="h-10 w-full rounded-md" />
                </div>
              ))}
              <Skeleton className="h-11 w-36 rounded-lg sm:h-9" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
