"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
      <CardHeader>
        <CardTitle>Application details</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2 rounded-lg border p-4 text-sm">
          {request.documents.map((document) => (
            <div
              key={document.documentTypeId}
              className="flex justify-between gap-4"
            >
              <span>{document.name}</span>
              <span>₱{document.unitPrice.toLocaleString()}</span>
            </div>
          ))}
        </div>

        <dl className="grid grid-cols-2 gap-3 text-sm">
          <dt className="text-muted-foreground">Reference</dt>
          <dd className="font-mono">{request.referenceNumber}</dd>
          <dt className="text-muted-foreground">Total</dt>
          <dd className="font-semibold">
            ₱{request.totalPrice.toLocaleString()}
          </dd>
          <dt className="text-muted-foreground">Submitted</dt>
          <dd>{request.createdAt}</dd>
        </dl>
        {onContinue && (
          <Button className="mx-auto flex w-fit" onClick={onContinue}>
            Continue to payment
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
