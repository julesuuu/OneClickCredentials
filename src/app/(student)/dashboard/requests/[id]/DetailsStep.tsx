"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { RequestFlowData } from "./flow-types";

export function DetailsStep({
  flow,
  onContinue,
}: {
  flow: RequestFlowData;
  onContinue: () => void;
}) {
  const { request } = flow;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Request details</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <dt className="text-muted-foreground">Document</dt>
          <dd>{request.documentTypeName}</dd>
          <dt className="text-muted-foreground">Quantity</dt>
          <dd>{request.quantity}</dd>
          <dt className="text-muted-foreground">Unit price</dt>
          <dd>₱{request.unitPrice.toLocaleString()}</dd>
          <dt className="text-muted-foreground">Total</dt>
          <dd className="font-semibold">
            ₱{request.totalPrice.toLocaleString()}
          </dd>
          <dt className="text-muted-foreground">Notes</dt>
          <dd>{request.notes ?? "—"}</dd>
          <dt className="text-muted-foreground">Requested</dt>
          <dd>{request.createdAt}</dd>
        </dl>
        <Button onClick={onContinue}>Continue to payment</Button>
      </CardContent>
    </Card>
  );
}
