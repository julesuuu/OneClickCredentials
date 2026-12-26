import { Skeleton } from "@/components/ui/skeleton";
import { AdminTableSkeleton } from "./admin-table-skeleton";

type QueuePage = "Requests" | "Payments" | "Appointments";

export function QueueLoading({ page }: { page: QueuePage }) {
  return (
    <div className="space-y-5">
      <h1 data-admin-page-heading="" className="sr-only">{page}</h1>
      <span className="sr-only" role="status">Loading {page.toLowerCase()}…</span>
      {page === "Payments" && (
        <div aria-hidden="true" className="flex flex-wrap gap-4 border-b pb-2 sm:gap-6">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-36" />
          <Skeleton className="h-9 w-28" />
        </div>
      )}
      <div aria-hidden="true" className="flex flex-wrap items-center gap-3">
        <Skeleton className="h-11 w-full sm:max-w-md sm:flex-[1_1_12rem]" />
        {page !== "Payments" && (
          <Skeleton className="h-12 w-72 max-w-full md:h-11" />
        )}
        <Skeleton className="h-11 w-40" />
        {page === "Appointments" && <Skeleton className="h-11 w-40" />}
        <Skeleton className={page === "Appointments" ? "h-11 w-40 sm:ml-auto" : "h-11 w-24 sm:ml-auto"} />
      </div>
      <AdminTableSkeleton />
    </div>
  );
}
