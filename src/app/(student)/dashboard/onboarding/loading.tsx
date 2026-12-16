import { Skeleton } from "@/components/ui/skeleton";

export default function OnboardingLoading() {
  return (
    <div role="status" className="mx-auto w-full max-w-3xl space-y-5 py-2 sm:py-4">
      <span className="sr-only">Loading student profile setup</span>
      <div className="space-y-4">
        <Skeleton className="h-8 w-72 max-w-full" />
        <div className="grid grid-cols-3 gap-2.5">
          {[0, 1, 2].map((step) => (
            <Skeleton key={step} className="h-8 w-full" />
          ))}
        </div>
      </div>
      <div className="rounded-xl border border-border/70 bg-card">
        <div className="border-b border-border/70 p-5">
          <Skeleton className="h-6 w-52 max-w-full" />
          <Skeleton className="mt-2 h-4 w-72 max-w-full" />
        </div>
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          {Array.from({ length: 6 }, (_, field) => (
            <div key={field} className="space-y-2">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-10 w-full rounded-md" />
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2 border-t border-border/70 bg-muted/25 p-4">
          <Skeleton className="h-10 w-20 rounded-lg" />
          <Skeleton className="h-10 w-28 rounded-lg" />
        </div>
      </div>
    </div>
  );
}
