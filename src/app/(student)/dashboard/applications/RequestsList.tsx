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
import {
  isPaymentStepComplete,
  isTerminalRequest,
} from "@/lib/appointment-rules";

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
    channel: string | null;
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

function paymentLabel(payment: NonNullable<Request["payment"]>) {
  if (!payment.channel && payment.status === "Pending") return "Payment pending";
  return `${payment.method} payment: ${payment.status}`;
}

function NextStep({ request }: { request: Request }) {
  const { appointment, payment } = request;
  if (appointment && ["Scheduled", "Completed"].includes(appointment.status)) {
    return (
      <p className="text-sm">
        {appointment.status === "Scheduled"
          ? "Pickup scheduled"
          : "Pickup completed"}
        : {format(new Date(appointment.date), "MMM d, yyyy")} (
        {appointment.timeSlot})
      </p>
    );
  }

  const paymentStatus = payment?.status ?? null;
  if (
    appointment?.status === "No-show" ||
    isTerminalRequest({ requestStatus: request.status, paymentStatus })
  ) {
    return (
      <span className="text-sm text-muted-foreground">No action needed</span>
    );
  }

  const paymentComplete = isPaymentStepComplete({
    paymentStatus,
    paymentChannel: payment?.channel ?? null,
  });
  return (
    <Button
      asChild
      variant="outline"
      size="sm"
      className="min-h-11 @4xl:min-h-0"
    >
      <Link href={`/dashboard/applications/${request.id}${payment ? "" : "?step=details"}`}>
        {!payment
          ? "View application"
          : paymentComplete
            ? "Schedule pickup"
            : "Continue to payment"}
      </Link>
    </Button>
  );
}

export function RequestsList({ requests }: RequestsListProps) {
  return (
    <div className="@container mx-auto w-full py-3 sm:py-10">
      <div className="mb-6 flex flex-col items-start gap-4 @md:flex-row @md:items-center @md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Applications</h1>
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
        <>
          <ul
            aria-label="Applications"
            className="divide-y border-y @4xl:hidden"
          >
            {requests.map((request) => (
              <li key={request.id} className="space-y-3 py-5 wrap-anywhere">
                <h2 className="text-base font-semibold">
                  {request.documentSummary}
                </h2>
                <Badge
                  variant={statusConfig[request.status]?.variant ?? "secondary"}
                >
                  Application {request.status.toLowerCase()}
                </Badge>
                {request.declineReason && (
                  <p className="text-sm text-destructive">
                    {request.declineReason}
                  </p>
                )}
                <p className="text-sm">
                  <strong>₱{request.totalPrice.toLocaleString()} total</strong>
                  <span className="block text-muted-foreground">
                    {request.payment ? paymentLabel(request.payment) : "Not paid"}
                  </span>
                </p>
                <p className="text-sm text-muted-foreground">
                  {request.referenceNumber}
                  <br />
                  Submitted{" "}
                  {format(
                    new Date(request.createdAt),
                    "MMM d, yyyy 'at' h:mm a",
                  )}
                </p>
                <NextStep request={request} />
              </li>
            ))}
          </ul>
          <Card className="hidden @4xl:flex">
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
                              statusConfig[request.status]?.variant ||
                              "secondary"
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
                              {paymentLabel(request.payment)}
                            </Badge>
                          ) : (
                            <span className="text-sm text-muted-foreground">
                              Not paid
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <NextStep request={request} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
