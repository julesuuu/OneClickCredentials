import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export function DashboardCardsSkeleton() {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]" aria-busy="true">
      <span className="sr-only" role="status">Loading dashboard cards…</span>
      <Card className="gap-2 pt-3">
        <CardHeader>
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-4 w-44" />
        </CardHeader>
        <CardContent className="divide-y">
          {Array.from({ length: 5 }, (_, row) => (
            <div key={row} className="space-y-2 py-3">
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-5 w-1/2" />
            </div>
          ))}
          <Skeleton className="mt-3 h-6 w-4/5" />
        </CardContent>
      </Card>
      <Card className="gap-2 pt-3">
        <CardHeader>
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-40" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-32 rounded-lg" />
          <Skeleton className="h-32 rounded-lg" />
          <Skeleton className="h-6 w-44" />
        </CardContent>
      </Card>
      <Skeleton className="h-[30rem] rounded-xl" />
      <Skeleton className="h-60 rounded-xl" />
    </div>
  );
}
