"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateOnly } from "@/lib/appointment-rules";
import { canCancelRequestWithCheckout } from "@/lib/request-rules";
import { CancelControl } from "../../transactions/TrackerActions";
import type { RequestFlowData } from "./flow-types";

export function DetailsStep({
  flow,
  onContinue,
  onEdit,
}: {
  flow: RequestFlowData;
  onContinue?: () => void;
  onEdit?: () => void;
}) {
  const { request } = flow;
  const blockedByPickup = flow.appointment?.status === "Scheduled" &&
    canCancelRequestWithCheckout({
      requestStatus: request.status,
      paymentStatus: flow.payment?.status,
      appointmentStatus: null,
      checkout: flow.checkout,
    });

  return (
    <Card>
      <CardHeader className="border-b border-border/70 pb-4">
        <CardTitle as="h2">Request details</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 pt-2">
        <div className="divide-y rounded-lg bg-secondary text-sm">
          {request.documents.map((document) => (
            <div
              key={document.documentTypeId}
              className="flex flex-col gap-1 p-2 @min-[18rem]/flow:flex-row @min-[18rem]/flow:items-baseline @min-[18rem]/flow:justify-between @min-[18rem]/flow:gap-4 @min-[18rem]/flow:px-4 @min-[18rem]/flow:py-3"
            >
              <span className="font-medium text-foreground">
                {document.name}
              </span>
              <span className="shrink-0 font-medium tabular-nums text-foreground">
                ₱{document.unitPrice.toLocaleString()}
              </span>
            </div>
          ))}
        </div>

        <dl className="grid grid-cols-1 gap-3 rounded-lg border border-border/70 p-2 text-sm @min-[18rem]/flow:p-4 @min-[32rem]/flow:grid-cols-3">
          <div>
            <dt className="text-xs font-medium text-muted-foreground">
              Reference
            </dt>
            <dd className="mt-0.5 font-mono text-sm font-medium tabular-nums">
              {request.referenceNumber}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted-foreground">Total</dt>
            <dd className="mt-0.5 text-base font-semibold tabular-nums">
              ₱{request.totalPrice.toLocaleString()}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted-foreground">
              Submitted
            </dt>
            <dd className="mt-0.5 text-sm font-medium tabular-nums">
              {formatDateOnly(request.createdAt, {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </dd>
          </div>
        </dl>
        {!flow.isTerminal && !flow.canCancel && (blockedByPickup ||
          ["Processing", "Ready"].includes(request.status)) && (
          <p className="text-sm text-muted-foreground">
            {blockedByPickup
              ? "This request cannot be cancelled while pickup is scheduled. Cancel the pickup appointment in Transactions first."
              : "Processing has started. Contact the registrar if you need to cancel this request."}
          </p>
        )}
        {onContinue ? (
          <div className="flex flex-col-reverse gap-3 pt-1 @min-[36rem]/flow:flex-row @min-[36rem]/flow:items-center @min-[36rem]/flow:justify-between">
            <div className="flex flex-col gap-2 @min-[36rem]/flow:flex-row @min-[36rem]/flow:items-center">
              {onEdit && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 w-full sm:min-h-10 sm:w-auto"
                  onClick={onEdit}
                >
                  Edit documents
                </Button>
              )}
              {flow.canCancel && (
                <CancelControl
                  kind="request"
                  id={request.id}
                  reference={request.referenceNumber}
                  revision={flow.revision}
                />
              )}
            </div>
            <Button
              className="min-h-11 w-full sm:min-h-10 sm:w-auto"
              onClick={onContinue}
            >
              Continue to payment
            </Button>
          </div>
        ) : (
          <Button asChild variant="outline" className="min-h-11 w-full sm:w-auto">
            <Link href="/dashboard/transactions">Back to transactions</Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
