import { Skeleton } from "@/components/ui/skeleton";
import { AdminTableSkeleton } from "../admin-table-skeleton";

const ACCOUNT_COLUMNS = ["w-40", "w-24", "w-20"];

export default function AdminAccountsLoading() {
  return (
    <div className="space-y-5">
      <h1 data-admin-page-heading="" className="sr-only">Accounts</h1>
      <div aria-hidden="true" className="grid items-end justify-between gap-3 sm:grid-cols-[minmax(0,28rem)_auto]">
        <Skeleton className="h-11" />
        <Skeleton className="h-11 w-32 sm:justify-self-end" />
      </div>
      <AdminTableSkeleton label="Loading accounts…" columns={ACCOUNT_COLUMNS} />
    </div>
  );
}
