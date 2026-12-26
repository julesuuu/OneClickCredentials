import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminTableSkeleton } from "../admin-table-skeleton";

const DOCUMENT_COLUMNS = ["w-28", "w-40", "w-16", "w-14", "w-24"];

export default function AdminDocumentTypesLoading() {
  return (
    <div className="space-y-5">
      <h1 data-admin-page-heading="" className="sr-only">Documents</h1>
      <span className="sr-only" role="status">Loading document types…</span>
      <div aria-hidden="true" className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Skeleton className="h-5 w-64 max-w-full" />
        <Skeleton className="h-11 w-full sm:w-36 sm:min-h-8 sm:h-8" />
      </div>
      <div aria-hidden="true" className="space-y-3 lg:hidden">
        {Array.from({ length: 3 }, (_, index) => (
          <Card key={index}>
            <CardContent className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-2">
                  <Skeleton className="h-5 w-32 max-w-full" />
                  <Skeleton className="h-4 w-44 max-w-full" />
                </div>
                <Skeleton className="h-5 w-12 shrink-0" />
              </div>
              <div className="flex items-center justify-between gap-3 border-t pt-3">
                <Skeleton className="h-4 w-14" />
                <Skeleton className="h-11 w-24" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <AdminTableSkeleton columns={DOCUMENT_COLUMNS} className="hidden lg:block" />
    </div>
  );
}
