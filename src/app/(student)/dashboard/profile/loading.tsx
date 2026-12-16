import { Skeleton } from "@/components/ui/skeleton";

export default function ProfileLoading() {
  return (
    <div role="status" className="mx-auto w-full max-w-3xl space-y-5">
      <span className="sr-only">Loading your profile</span>
      <div>
        <Skeleton className="h-8 w-40 max-w-full" />
        <Skeleton className="mt-2 h-4 w-72 max-w-full" />
      </div>
      <div className="rounded-xl border border-border/70 bg-card">
        <div className="flex flex-col items-center gap-4 border-b border-border/70 p-6 sm:flex-row">
          <Skeleton className="size-16 shrink-0 rounded-full" />
          <div className="w-full space-y-2 sm:flex-1">
            <Skeleton className="h-5 w-48 max-w-full" />
            <Skeleton className="h-4 w-56 max-w-full" />
          </div>
        </div>
        <div className="space-y-6 p-6">
          {[0, 1, 2].map((group) => (
            <div key={group} className="space-y-3">
              <Skeleton className="h-4 w-36" />
              <div className="grid gap-4 sm:grid-cols-2">
                {[0, 1].map((field) => (
                  <div key={field} className="space-y-2">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-10 w-full rounded-md" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2 border-t border-border/70 bg-muted/25 p-4">
          <Skeleton className="h-11 w-24 rounded-lg sm:h-9" />
          <Skeleton className="h-11 w-32 rounded-lg sm:h-9" />
        </div>
      </div>
    </div>
  );
}
