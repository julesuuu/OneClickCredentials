import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface AdminTableSkeletonProps {
  label?: string;
  columns?: readonly string[];
  className?: string;
}

const QUEUE_COLUMNS = ["w-20", "w-32", "w-36", "w-16", "w-20"];

export function AdminTableSkeleton({
  label,
  columns = QUEUE_COLUMNS,
  className,
}: AdminTableSkeletonProps) {
  return (
    <div
      className={cn("@container divide-y overflow-hidden rounded-lg border bg-card", className)}
      role={label ? "status" : undefined}
    >
      {label && <span className="sr-only">{label}</span>}
      <div aria-hidden="true" className="flex h-10 items-center gap-4 px-4">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="ml-auto hidden h-3 w-16 @2xl:block" />
      </div>
      {Array.from({ length: 5 }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="grid grid-cols-2 items-center gap-x-4 gap-y-3 px-4 py-4 @2xl:grid-flow-col @2xl:auto-cols-fr @2xl:grid-cols-none @2xl:py-5"
        >
          {columns.map((width, column) => (
            <Skeleton
              key={column}
              className={cn(
                "h-4 max-w-full",
                width,
                column === 2 && "@max-2xl:col-span-2",
              )}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
