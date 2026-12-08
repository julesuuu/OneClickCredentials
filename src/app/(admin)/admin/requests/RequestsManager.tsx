"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { summarizeDocuments } from "@/lib/request-documents";
import { StatusBadge } from "../status-badge";
import {
  adminMarkPaymentPaid,
  adminMarkPaymentRefunded,
} from "../payments/actions";
import { scheduleHref, updateWorkspaceParams } from "../workspace-links";
import {
  getAdminRequestRecord,
  getAllRequests,
  rejectRequest,
  updateRequestStatus,
} from "./actions";
import { RequestRecord } from "./RequestRecord";

const views = {
  all: "All requests",
  review: "Payments to review",
  history: "Payment history",
};
const paymentStatuses = ["Pending", "Paid", "Failed", "Refunded", "Cancelled"];
const requestStatuses = [
  "Pending",
  "Processing",
  "Ready",
  "Completed",
  "Rejected",
  "Cancelled",
];

export default function RequestsManager() {
  const params = useSearchParams();
  const requestedView = params.get("view");
  const view =
    requestedView === "review" || requestedView === "history"
      ? requestedView
      : "all";
  const paymentView = view !== "all";
  const statuses = paymentView ? paymentStatuses : requestStatuses;
  const status = statuses.find((s) => s === params.get("status")) ?? "";
  const search = params.get("q") ?? "";
  const id = params.get("request");
  const list = useQuery({
    queryKey: ["admin-requests", view],
    queryFn: () => getAllRequests(view),
  });
  const router = useRouter();
  const listHeading = useRef<HTMLHeadingElement>(null);
  const rowIndex = useRef(0);
  const opener = useRef<HTMLButtonElement | null>(null);
  const schedule = params.get("schedule");
  const close = () => {
    const context = new URLSearchParams(schedule ?? "");
    const booking = context.get("booking");
    if (booking) {
      router.replace(scheduleHref(booking, schedule ?? ""));
      return;
    }
    if (window.history.state?.fromQueue) window.history.back();
    else updateWorkspaceParams({ request: null, schedule: null });
    requestAnimationFrame(() => {
      const links =
        document.querySelectorAll<HTMLButtonElement>("[data-record-link]");
      const target = opener.current?.isConnected
        ? opener.current
        : links[Math.min(rowIndex.current, links.length - 1)];
      (target ?? listHeading.current)?.focus({ preventScroll: true });
    });
  };
  const rows = (list.data ?? []).filter((r) => {
    if (
      view !== "review" &&
      status &&
      (paymentView ? r.payment?.status : r.status) !== status
    )
      return false;
    return [
      r.referenceNumber,
      r.user.studentProfile?.fullName,
      r.user.studentProfile?.studentNumber,
      r.user.email,
    ].some((value) =>
      value?.toLowerCase().includes(search.trim().toLowerCase()),
    );
  });
  const columns = id
    ? ["Reference", "Student", "Status"]
    : [
        "Reference",
        "Student",
        "Documents",
        "Amount",
        ...(paymentView ? ["Method", "Receipts"] : []),
        "Status",
        "Date",
      ];
  const totals =
    view === "history" &&
    list.data?.reduce(
      (sum, { payment }) => {
        if (payment?.status === "Paid") sum.collected += payment.amount;
        if (payment?.status === "Pending" || payment?.status === "Failed")
          sum.outstanding += payment.amount;
        return sum;
      },
      { collected: 0, outstanding: 0 },
    );
  return (
    <div className="space-y-5">
      <h1
        ref={listHeading}
        tabIndex={-1}
        className="text-3xl font-bold tracking-tight"
      >
        Requests
      </h1>
      <nav aria-label="Request views" className="flex gap-5 border-b">
        {Object.entries(views).map(([key, label]) => (
          <button
            key={key}
            aria-current={view === key ? "page" : undefined}
            className={
              view === key
                ? "border-b-2 border-primary pb-3 font-semibold"
                : "pb-3 text-muted-foreground"
            }
            onClick={() =>
              updateWorkspaceParams({
                view: key,
                status: null,
                q: null,
                request: null,
                schedule: null,
              })
            }
          >
            {label}
          </button>
        ))}
      </nav>
      {totals && (
        <p className="text-sm text-muted-foreground">
          All payments: ₱{totals.collected.toLocaleString()} collected · ₱
          {totals.outstanding.toLocaleString()} outstanding
        </p>
      )}
      <div className="flex gap-3">
        <Input
          aria-label="Search requests"
          placeholder="Search by reference, student name or number"
          className="max-w-md"
          value={search}
          onChange={(e) => updateWorkspaceParams({ q: e.target.value })}
        />
        {view !== "review" && (
          <select
            aria-label="Filter by status"
            className="rounded-md border bg-background px-3 text-sm"
            value={status}
            onChange={(e) => updateWorkspaceParams({ status: e.target.value })}
          >
            <option value="">All statuses</option>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
      </div>
      <div
        className={
          id
            ? "grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(21rem,38%)]"
            : ""
        }
      >
        <div className="min-w-0">
          {list.isError ? (
            <Button variant="outline" onClick={() => list.refetch()}>
              Could not load queue · Retry
            </Button>
          ) : list.isLoading ? (
            <p role="status">Loading queue…</p>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    {columns.map((h) => (
                      <TableHead key={h}>{h}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r, index) => (
                    <TableRow
                      key={r.id}
                      data-state={id === r.id ? "selected" : undefined}
                    >
                      <TableCell>
                        <button
                          className="font-mono underline"
                          data-record-link
                          onClick={(e) => {
                            opener.current = e.currentTarget;
                            rowIndex.current = index;
                            updateWorkspaceParams(
                              { request: r.id, schedule: null },
                              !id,
                            );
                          }}
                        >
                          {r.referenceNumber}
                        </button>
                      </TableCell>
                      <TableCell>
                        {r.user.studentProfile?.fullName ?? r.user.email}
                        <div className="text-xs text-muted-foreground">
                          {r.user.studentProfile?.studentNumber}
                        </div>
                      </TableCell>
                      {!id && (
                        <>
                          <TableCell>
                            {summarizeDocuments(
                              r.items.map((i) => i.documentType.name),
                            )}
                          </TableCell>
                          <TableCell>
                            ₱
                            {(paymentView && r.payment
                              ? r.payment.amount
                              : r.totalPrice
                            ).toLocaleString()}
                          </TableCell>
                          {paymentView && (
                            <>
                              <TableCell>{r.payment?.method}</TableCell>
                              <TableCell>
                                {r.payment?._count.uploads || "—"}
                              </TableCell>
                            </>
                          )}
                        </>
                      )}
                      <TableCell>
                        <StatusBadge
                          status={
                            (paymentView ? r.payment?.status : r.status) ?? "—"
                          }
                        />
                      </TableCell>
                      {!id && (
                        <TableCell>
                          {new Date(
                            paymentView && r.payment
                              ? r.payment.createdAt
                              : r.createdAt,
                          ).toLocaleDateString("en-PH", {
                            timeZone: "Asia/Manila",
                          })}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                  {!rows.length && (
                    <TableRow>
                      <TableCell
                        colSpan={columns.length}
                        className="py-8 text-center"
                      >
                        {search || status
                          ? "No matching records."
                          : view === "review"
                            ? "No payments waiting for review."
                            : "No records yet."}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
        {id && <RecordPanel key={id} id={id} close={close} />}
      </div>
    </div>
  );
}

function RecordPanel({ id, close }: { id: string; close: () => void }) {
  const detail = useQuery({
    queryKey: ["admin-record", id],
    queryFn: () => getAdminRequestRecord(id!),
    enabled: !!id,
  });
  const client = useQueryClient();
  const router = useRouter();
  const mutation = useMutation({
    mutationFn: async (action: () => Promise<unknown>) => {
      await action();
    },
    onSuccess: () => toast.success("Record updated."),
    onError: (e) => toast.error(e.message),
    onSettled: async (_, error) => {
      await Promise.all(
        ["admin-record", "admin-requests", "admin-appointments"].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      );
      router.refresh();
      if (
        !error &&
        window.location.pathname === "/admin/requests" &&
        new URLSearchParams(window.location.search).get("request") === id
      )
        close();
    },
  });
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [id]);
  return (
    <aside
      aria-labelledby="record-heading"
      className="sticky top-16 max-h-[calc(100dvh-5rem)] space-y-4 overflow-auto rounded-lg border bg-card p-5"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.defaultPrevented) {
          e.stopPropagation();
          close();
        }
      }}
    >
      <header className="flex items-center justify-between gap-3">
        <h2
          id="record-heading"
          tabIndex={-1}
          ref={heading}
          className="text-lg font-semibold"
        >
          Request record
        </h2>
        <Button variant="outline" size="sm" onClick={close}>
          Close record
        </Button>
      </header>
      {detail.isError ? (
        <Button onClick={() => detail.refetch()}>
          Could not load request · Retry
        </Button>
      ) : detail.isLoading ? (
        <p>Loading record…</p>
      ) : detail.data ? (
        <RequestRecord
          key={id}
          request={detail.data}
          isPending={mutation.isPending}
          onReject={(key, reason) =>
            mutation.mutate(() => rejectRequest(key, reason))
          }
          onStatusUpdate={(key, next) =>
            mutation.mutate(() => updateRequestStatus(key, next))
          }
          onMarkPaid={(key) => mutation.mutate(() => adminMarkPaymentPaid(key))}
          onRefund={(key) =>
            mutation.mutate(() => adminMarkPaymentRefunded(key))
          }
        />
      ) : (
        <p>Request not found.</p>
      )}
    </aside>
  );
}
