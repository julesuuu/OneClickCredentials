"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { CreditCard } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PaymentActions } from "./PaymentActions";

export interface PaymentListItem {
  id: string;
  amount: number;
  method: string;
  status: string;
  referenceNumber: string | null;
  failureReason: string | null;
  createdAt: Date;
  paidAt: Date | null;
  documentRequest: {
    id: string;
    referenceNumber: string;
    documentSummary: string;
    totalPrice: number;
    status: string;
  };
  uploads: Array<{
    id: string;
    url: string;
    name: string;
    fileType: string;
  }>;
}

const statusVariant: Record<
  string,
  "default" | "secondary" | "outline" | "destructive"
> = {
  Pending: "secondary",
  Paid: "default",
  Failed: "destructive",
  Refunded: "outline",
  Cancelled: "outline",
};

const filters = [
  { value: "all", label: "All" },
  { value: "outstanding", label: "Outstanding" },
  { value: "paid", label: "Paid" },
] as const;

type Filter = (typeof filters)[number]["value"];

interface PaymentsListProps {
  payments: PaymentListItem[];
  canceled: boolean;
}

function PaymentControls({ payment }: { payment: PaymentListItem }) {
  return (
    <PaymentActions
      paymentId={payment.id}
      documentRequestId={payment.documentRequest.id}
      canPay={payment.status === "Pending" || payment.status === "Failed"}
      hasReceipt={payment.uploads.length > 0}
      receiptUrl={payment.uploads[0]?.url}
    />
  );
}

export function PaymentsList({ payments, canceled }: PaymentsListProps) {
  const [filter, setFilter] = useState<Filter>("all");

  const outstanding = payments
    .filter((p) => p.status === "Pending" || p.status === "Failed")
    .reduce((sum, p) => sum + p.amount, 0);

  const collected = payments
    .filter((p) => p.status === "Paid")
    .reduce((sum, p) => sum + p.amount, 0);

  const filtered = useMemo(() => {
    if (filter === "outstanding") {
      return payments.filter(
        (p) => p.status === "Pending" || p.status === "Failed",
      );
    }
    if (filter === "paid") {
      return payments.filter((p) => p.status === "Paid");
    }
    return payments;
  }, [filter, payments]);

  return (
    <div className="@container space-y-6">
      {canceled && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
          Checkout canceled — no payment was taken.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Outstanding Balance</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-2xl font-bold">
              ₱{outstanding.toLocaleString()}
            </p>
            <p className="text-sm text-muted-foreground">
              Pending or failed payments
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Paid</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-2xl font-bold">₱{collected.toLocaleString()}</p>
            <p className="text-sm text-muted-foreground">Confirmed payments</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap gap-2">
        {filters.map(({ value, label }) => (
          <Button
            key={value}
            size="sm"
            variant={filter === value ? "default" : "outline"}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {label}
          </Button>
        ))}
      </div>

      {payments.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <CreditCard className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="text-lg font-semibold">No payments yet</h3>
            <p className="mt-2 text-muted-foreground">
              Create an application to get started.
            </p>
            <Button className="mt-4" asChild>
              <Link href="/dashboard/applications/new">New Application</Link>
            </Button>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          No payments match this filter.
        </p>
      ) : (
        <>
          <ul aria-label="Payments" className="divide-y border-y @4xl:hidden">
            {filtered.map((payment) => (
              <li key={payment.id} className="space-y-3 py-5 wrap-anywhere">
                <h3 className="font-semibold">
                  {payment.documentRequest.documentSummary}
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <strong>₱{payment.amount.toLocaleString()}</strong>
                  <Badge variant={statusVariant[payment.status] ?? "secondary"}>
                    {payment.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {payment.method}
                  <br />
                  {payment.documentRequest.referenceNumber}
                  <br />
                  {format(new Date(payment.createdAt), "MMM d, yyyy")}
                </p>
                {payment.failureReason && (
                  <p className="text-sm text-destructive">
                    {payment.failureReason}
                  </p>
                )}
                <PaymentControls payment={payment} />
              </li>
            ))}
          </ul>
          <Card className="hidden @4xl:flex">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Document</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell>
                        <div className="font-medium">
                          {payment.documentRequest.documentSummary}
                        </div>
                        <div className="font-mono text-xs text-muted-foreground">
                          {payment.documentRequest.referenceNumber}
                        </div>
                        {payment.failureReason && (
                          <div className="text-xs text-destructive">
                            {payment.failureReason}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>₱{payment.amount.toLocaleString()}</TableCell>
                      <TableCell>{payment.method}</TableCell>
                      <TableCell>
                        <Badge
                          variant={statusVariant[payment.status] ?? "secondary"}
                        >
                          {payment.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {format(new Date(payment.createdAt), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell className="text-right">
                        <PaymentControls payment={payment} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
