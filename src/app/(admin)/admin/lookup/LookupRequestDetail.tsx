"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { AccountActor } from "@/lib/account-permissions";
import { PaymentDetails } from "../payments/PaymentDetails";
import { RequestRecord } from "../requests/RequestRecord";
import { getAdminRequestRecord } from "../requests/actions";

export function LookupRequestDetail({
  requestId,
  viewer,
}: {
  requestId: string;
  viewer: AccountActor;
}) {
  const detail = useQuery({
    queryKey: ["admin-record", viewer.id, viewer.role, requestId],
    queryFn: () => getAdminRequestRecord(requestId),
  });
  const request = detail.data;

  if (detail.isError) {
    return (
      <div className="space-y-3 border-t pt-4">
        <p className="font-medium">Could not load this request.</p>
        <Button variant="outline" onClick={() => detail.refetch()}>
          Retry
        </Button>
      </div>
    );
  }
  if (detail.isLoading) {
    return (
      <div className="space-y-3 border-t pt-4">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-4 w-56" />
      </div>
    );
  }
  if (!request) {
    return (
      <div className="space-y-2 border-t pt-4">
        <p className="font-medium">Request not found.</p>
        <p className="text-sm text-muted-foreground">
          It may have been removed.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 border-t pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-sm font-medium">
          {request.referenceNumber}
        </p>
        <Link
          href={`/admin/requests?request=${request.id}`}
          className="inline-flex min-h-11 items-center text-sm text-primary-text underline"
        >
          Open request
        </Link>
      </div>
      <RequestRecord request={request} />
      {request.payment ? (
        <PaymentDetails payment={request.payment} />
      ) : (
        <section className="space-y-2">
          <h3 className="font-semibold">Payment details</h3>
          <p className="text-sm text-muted-foreground">
            No payment recorded for this request.
          </p>
        </section>
      )}
    </div>
  );
}
