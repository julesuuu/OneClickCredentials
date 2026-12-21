"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateOnly } from "@/lib/appointment-rules";
import type { RequestFlowData } from "./flow-types";

export function DetailsStep({
  flow,
  onContinue,
}: {
  flow: RequestFlowData;
  onContinue?: () => void;
}) {
  const { request } = flow;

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
              className="flex items-baseline justify-between gap-4 px-4 py-3"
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

        <dl className="grid grid-cols-1 gap-3 rounded-lg border border-border/70 p-4 text-sm sm:grid-cols-3">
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
        {onContinue ? (
          <div className="flex justify-end pt-1">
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
