import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export function DashboardCardsSkeleton() {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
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
      <Card className="gap-2 pt-3">
        <CardHeader>
          <Skeleton className="h-5 w-32" />
        </CardHeader>
        <CardContent className="divide-y">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="space-y-2 py-3">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-2/5" />
            </div>
          ))}
        </CardContent>
      </Card>
      <Card className="gap-0 pt-3">
        <CardHeader>
          <Skeleton className="h-5 w-36" />
        </CardHeader>
        <CardContent className="space-y-2.5 pt-2">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center gap-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-2 min-w-0 flex-1 rounded-full" />
              <Skeleton className="h-4 w-8" />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
