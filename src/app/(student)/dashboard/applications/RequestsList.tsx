"use client";

import Link from "next/link";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, FileText, Clock, CheckCircle, XCircle } from "lucide-react";

interface Request {
  id: string;
  referenceNumber: string;
  documentSummary: string;
  totalPrice: number;
  status: string;
  declineReason: string | null;
  createdAt: Date;
  payment: {
    id: string;
    status: string;
    method: string;
  } | null;
  appointment: {
    id: string;
    date: Date;
    timeSlot: string;
    status: string;
  } | null;
}

interface RequestsListProps {
  requests: Request[];
}

const statusConfig: Record<
  string,
  {
    variant: "default" | "secondary" | "outline" | "destructive";
    icon: typeof Clock;
  }
> = {
  Pending: { variant: "secondary", icon: Clock },
  Processing: { variant: "default", icon: Clock },
  Ready: { variant: "default", icon: CheckCircle },
  Completed: { variant: "default", icon: CheckCircle },
  Rejected: { variant: "destructive", icon: XCircle },
  Cancelled: { variant: "outline", icon: XCircle },
};

export function RequestsList({ requests }: RequestsListProps) {
  return (
    <div className="container mx-auto py-10">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            My Applications
          </h1>
          <p className="mt-1 text-muted-foreground">
            Track and manage your applications
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard/applications/new">
            <Plus className="mr-2 h-4 w-4" />
            New Application
          </Link>
        </Button>
      </div>

      {requests.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <FileText className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="text-lg font-semibold">No Applications Yet</h3>
            <p className="mt-2 text-muted-foreground">
              You haven&apos;t submitted any applications yet.
            </p>
            <Button className="mt-4" asChild>
              <Link href="/dashboard/applications/new">
                Start Your First Application
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reference</TableHead>
                  <TableHead>Documents</TableHead>
                  <TableHead>Total Price</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Next Step</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((request) => {
                  const StatusIcon =
                    statusConfig[request.status]?.icon || Clock;
                  return (
                    <TableRow key={request.id}>
                      <TableCell className="font-mono text-xs">
                        {request.referenceNumber}
                      </TableCell>
                      <TableCell className="font-medium">
                        {request.documentSummary}
                      </TableCell>
                      <TableCell>
                        ₱{request.totalPrice.toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            statusConfig[request.status]?.variant || "secondary"
                          }
                        >
                          <StatusIcon className="mr-1 h-3 w-3" />
                          {request.status}
                        </Badge>
                        {request.declineReason && (
                          <div className="mt-1 max-w-[150px] truncate text-xs text-destructive">
                            {request.declineReason}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {format(new Date(request.createdAt), "MMM d, yyyy")}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {format(new Date(request.createdAt), "h:mm a")}
                        </div>
                      </TableCell>
                      <TableCell>
                        {request.payment ? (
                          <Badge
                            variant={
                              request.payment.status === "Paid"
                                ? "default"
                                : request.payment.status === "Failed"
                                  ? "destructive"
                                  : request.payment.status === "Refunded" ||
                                      request.payment.status === "Cancelled"
                                    ? "outline"
                                    : "secondary"
                            }
                          >
                            {request.payment.method} - {request.payment.status}
                          </Badge>
                        ) : (
                          <span className="text-sm text-muted-foreground">
                            Not paid
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        {request.appointment &&
                        ["Scheduled", "Completed"].includes(
                          request.appointment.status,
                        ) ? (
                          <div className="text-sm">
                            <div>
                              {format(
                                new Date(request.appointment.date),
                                "MMM d, yyyy",
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {request.appointment.timeSlot}
                            </div>
                          </div>
                        ) : request.appointment?.status === "No-show" ||
                          ["Rejected", "Cancelled", "Completed"].includes(
                            request.status,
                          ) ||
                          ["Refunded", "Cancelled"].includes(
                            request.payment?.status ?? "",
                          ) ? (
                          <span className="text-sm text-muted-foreground">
                            No action needed
                          </span>
                        ) : (
                          <Button asChild variant="outline" size="sm">
                            <Link href={`/dashboard/applications/${request.id}`}>
                              Continue
                            </Link>
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
