"use client";

import Link from "next/link";
import { format } from "date-fns";
import { CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { summarizeDocuments } from "@/lib/request-documents";

interface EligibleRequest {
  id: string;
  createdAt: Date;
  referenceNumber: string;
  items: { documentType: { name: string } }[];
}

export function EligibleRequestChooser({
  requests,
}: {
  requests: EligibleRequest[];
}) {
  if (requests.length === 0) {
    return (
      <div className="mx-auto max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle>No Requests Ready to Book</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground">
              You have no active requests. Create a request first.
            </p>
            <Button asChild>
              <Link href="/dashboard/requests/new">Create a Request</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Book a Pickup Appointment
        </h1>
        <p className="text-muted-foreground mt-1">
          Choose which request you are picking up. Details, payment, and booking
          happen in one place.
        </p>
      </div>

      {requests.map((request) => (
        <Card key={request.id}>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-6">
            <div className="flex items-center gap-3">
              <CalendarPlus className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="font-medium">
                  {summarizeDocuments(
                    request.items.map((item) => item.documentType.name),
                  )}
                </p>
                <p className="font-mono text-xs text-muted-foreground">
                  {request.referenceNumber}
                </p>
                <p className="text-xs text-muted-foreground">
                  Requested {format(new Date(request.createdAt), "MMM d, yyyy")}
                </p>
              </div>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href={`/dashboard/requests/${request.id}`}>Continue</Link>
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
