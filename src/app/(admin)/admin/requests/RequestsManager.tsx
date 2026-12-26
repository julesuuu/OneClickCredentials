"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  ClipboardList,
  CreditCard,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { StatusFilter } from "../status-filter";
import {
  linkedRecordHref,
  paymentViewFor,
  scheduleHref,
  updateWorkspaceParams,
} from "../workspace-links";
import { QueuePagination, updateFilters, useQueueSearch } from "../queue-pagination";
import { getPaymentSummary, getRequestPage } from "./actions";
import { RequestRecordDialog } from "./RequestRecordDialog";

const displayDate = new Intl.DateTimeFormat("en-PH", {
  timeZone: "Asia/Manila",
  month: "short",
  day: "numeric",
  year: "numeric",
});
const paymentStatuses = ["Pending", "Paid", "Failed", "Refunded", "Cancelled"];
const requestStatuses = [
  "Pending",
  "Processing",
  "Ready",
  "Completed",
  "Rejected",
  "Cancelled",
];

export default function RequestsManager({
  paymentView = false,
}: {
  paymentView?: boolean;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const view = paymentView
    ? paymentViewFor(params.get("view"), params.get("status"))
    : "all";
  const historyView = view === "history";
  const date = params.get("date") ?? "";
  const method = view === "history" ? (params.get("method") ?? "") : "";
  const statuses = paymentView ? paymentStatuses : requestStatuses;
  const status = statuses.find((s) => s === params.get("status")) ?? "";
  const sort = params.get("sort") === "oldest" ? "oldest" : "newest";
  const search = params.get("q") ?? "";
  const id = params.get("request");
  const schedule = params.get("schedule") ?? "";
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const rowIndex = useRef(0);
  const previousId = useRef<string | null>(null);
  const queue = useQueueSearch();
  const filters = {
    view, method, status, sort, date, search: queue.search, page: queue.page,
  } as const;
  const list = useQuery({
    queryKey: ["admin-requests", filters],
    queryFn: () => getRequestPage(filters),
    enabled: !queue.searching,
  });
  const summary = useQuery({
    queryKey: ["admin-requests", "payment-summary"],
    queryFn: () => getPaymentSummary(),
    enabled: paymentView,
  });

  useEffect(() => {
    if (previousId.current && !id) {
      requestAnimationFrame(() => {
        const links =
          document.querySelectorAll<HTMLButtonElement>("[data-record-link]");
        const target = opener.current?.isConnected
          ? opener.current
          : links[Math.min(rowIndex.current, links.length - 1)];
        (target ?? heading.current)?.focus({ preventScroll: true });
      });
    }
    previousId.current = id;
  }, [id]);

  const close = () => {
    if (id && params.get("origin")) {
      router.replace(linkedRecordHref(paymentView, id, params.toString()), {
        scroll: false,
      });
      return;
    }
    const context = new URLSearchParams(schedule);
    // Opened from an account detail: return to that Accounts list/dialog.
    if (context.get("account")) {
      const params = new URLSearchParams();
      for (const key of [
        "account",
        "q",
        "type",
        "role",
        "profile",
        "banned",
        "incomplete",
        "page",
      ]) {
        const value = context.get(key);
        if (value) params.set(key, value);
      }
      router.replace(`/admin/accounts?${params}`);
      return;
    }
    const booking = context.get("booking");
    if (booking) {
      router.replace(scheduleHref(booking, schedule));
      return;
    }
    if (window.history.state?.fromQueue) window.history.back();
    else updateWorkspaceParams({ request: null, schedule: null });
  };

  const rows = list.data?.rows ?? [];
  const methods = summary.data?.methods ?? [];
  const created = (r: (typeof rows)[number]) =>
    new Date(paymentView && r.payment ? r.payment.createdAt : r.createdAt);

  const columns = [
    "Date",
    "Student",
    paymentView ? "Method" : "Documents",
    paymentView ? "Amount" : "Payment",
    "Status",
  ];
  const filtered = search || date || method || ((historyView || !paymentView) && status);
  const clearFilters = () =>
    updateFilters({
      q: null,
      date: null,
      status: null,
      method: null,
      view: paymentView ? view : null,
    });

  const totals = view === "history" && summary.data?.totals;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            ref={heading}
            tabIndex={-1}
            className="text-3xl font-bold tracking-tight"
          >
            {paymentView ? "Payments" : "Requests"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {paymentView
              ? "Review payments and track their status"
              : "Manage student document requests and track their progress"}
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href={paymentView ? "/admin/requests" : "/admin/payments"}>
            {paymentView ? <ClipboardList /> : <CreditCard />}
            {paymentView ? "Requests" : "Payments"}
          </Link>
        </Button>
      </div>
      {paymentView && (
        <nav aria-label="Payment views" className="flex flex-wrap gap-4 border-b text-sm sm:gap-6">
          {Object.entries({
            review: "Pending payments",
            exceptions: "Checkout exceptions",
            history: "Payment history",
          }).map(([key, label]) => (
            <button
              key={key}
              aria-current={view === key ? "page" : undefined}
              className={`min-h-11 border-b-2 px-1 focus-visible:outline-2 focus-visible:outline-ring ${
                view === key
                  ? "border-sidebar-primary font-semibold"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
              onClick={() =>
                updateFilters({
                  view: key,
                  method: null,
                  status: null,
                  request: null,
                  schedule: null,
                })
              }
            >
              {label}
              {key === "review" && summary.data && (
                <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-foreground">
                  {summary.data.totals.pending}
                </span>
              )}
            </button>
          ))}
        </nav>
      )}
      {paymentView && summary.isError && (
        <Button variant="outline" onClick={() => summary.refetch()}>
          Could not load payment summary · Retry
        </Button>
      )}
      {totals && (
        <p className="text-sm font-medium leading-6 tabular-nums">
          All payments: ₱{totals.collected.toLocaleString()} collected · ₱
          {totals.outstanding.toLocaleString()} outstanding
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:max-w-md sm:flex-[1_1_18rem]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label={paymentView ? "Search payments" : "Search requests"}
            placeholder="Name, student no. or reference"
            className="pl-9"
            value={search}
            maxLength={320}
            onChange={(e) => updateFilters({ q: e.target.value })}
          />
        </div>
        {(historyView || !paymentView) && (
          <StatusFilter
            options={[
              { value: "", label: "All" },
              ...statuses.map((s) => ({ value: s, label: s })),
            ]}
            value={status}
            onChange={(value) =>
              updateFilters({
                status: value,
                view: paymentView ? view : null,
              })
            }
          />
        )}
        <div className="flex max-w-full flex-wrap items-center gap-3">
          {view === "history" && (
            <Select
              value={method || "all"}
              onValueChange={(value) =>
                updateFilters({
                  method: value === "all" ? null : value,
                })
              }
            >
              <SelectTrigger
                className="min-h-11 w-36 max-w-full"
                aria-label="Payment method"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="start">
                <SelectItem value="all">All methods</SelectItem>
                {methods.map((value) => (
                  <SelectItem key={value} value={value}>
                    {value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Input
            type="date"
            className="w-40"
            aria-label={paymentView ? "Payment date" : "Request date"}
            value={date}
            onChange={(e) => updateFilters({ date: e.target.value })}
          />
        </div>
        {filtered && rows.length > 0 && (
          <Button variant="ghost" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>
      {list.isError ? (
        <Button variant="outline" onClick={() => list.refetch()}>
          Could not load queue · Retry
        </Button>
      ) : list.isLoading || queue.searching ? (
        <div
          role="status"
          aria-label="Loading records"
          className="divide-y rounded-lg border bg-card"
        >
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="p-4">
              <Skeleton className="h-6 w-full" />
            </div>
          ))}
        </div>
      ) : !rows.length && queue.page > 1 ? (
        <p role="status">No more results on this page.</p>
      ) : !rows.length ? (
        <div
          role="status"
          className="space-y-3 rounded-lg border bg-card px-4 py-10 text-center"
        >
          <h2 className="font-semibold">
            {filtered
              ? "No matching records"
               : view === "exceptions"
                 ? "No checkout exceptions"
                 : view === "review"
                   ? "No pending payments"
                   : paymentView
                     ? "No payments yet"
                     : "No requests yet"}
          </h2>
          {filtered && (
            <Button variant="outline" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <div className="@container overflow-hidden rounded-lg border bg-card">
          <Table className="max-md:block">
            <TableHeader className="max-md:block">
              <TableRow className="max-md:block">
                {columns.map((heading) => {
                  const isDate = heading === "Date";
                  return (
                    <TableHead
                      key={heading}
                      aria-sort={
                        isDate
                          ? sort === "oldest"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                      className={
                        isDate
                          ? "max-md:block max-md:h-auto"
                          : heading === "Amount" || heading === "Payment"
                            ? "text-right max-md:sr-only"
                            : "max-md:sr-only"
                      }
                    >
                      {isDate ? (
                        <button
                          type="button"
                          className="inline-flex min-h-11 items-center gap-1 rounded-sm font-medium hover:underline focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none sm:min-h-8"
                          onClick={() =>
                            updateFilters({
                              sort: sort === "oldest" ? null : "oldest",
                            })
                          }
                          aria-label={`Sort by date: ${sort} first`}
                        >
                          <span className="max-md:hidden">Date</span>
                          <span className="md:hidden">
                            {sort === "oldest"
                              ? "Oldest first"
                              : "Newest first"}
                          </span>
                          {sort === "oldest" ? (
                            <ArrowUp className="size-4" />
                          ) : (
                            <ArrowDown className="size-4" />
                          )}
                        </button>
                      ) : (
                        heading
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            </TableHeader>
            <TableBody className="max-md:block">
              {rows.map((r, index) => (
                <TableRow
                  key={r.id}
                  className="cursor-pointer focus-within:bg-accent max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center max-md:p-2 @max-[20rem]:grid-cols-[minmax(0,1fr)]"
                  onClick={(event) => {
                    if ((event.target as HTMLElement).closest("button")) return;
                    event.currentTarget
                      .querySelector<HTMLButtonElement>(
                        "button[data-record-link]",
                      )
                      ?.click();
                  }}
                >
                  <TableCell className="font-medium max-md:col-span-2 max-md:text-xs max-md:text-muted-foreground @max-[20rem]:col-span-1">
                    {displayDate.format(created(r))}
                  </TableCell>
                  <TableCell className="min-w-0 whitespace-normal wrap-anywhere">
                    <div className="font-medium">
                      {r.user.studentProfile?.fullName ?? r.user.email}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {r.user.studentProfile?.studentNumber}
                    </div>
                  </TableCell>
                  <TableCell className="min-w-0 whitespace-normal wrap-anywhere max-md:col-start-1 max-md:row-start-3 @max-[20rem]:row-start-auto">
                    <div>
                      {paymentView
                        ? r.payment?.method
                        : summarizeDocuments(
                            r.items.map((i) => i.documentType.name),
                          )}
                    </div>
                    <button
                      className="min-h-11 max-w-full rounded-sm text-left font-mono text-xs text-primary-text wrap-anywhere underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring lg:min-h-8"
                      data-record-link
                      onClick={(event) => {
                        opener.current = event.currentTarget;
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
                  <TableCell className="text-right font-semibold tabular-nums max-md:col-start-2 max-md:row-start-3 @max-[20rem]:col-start-1 @max-[20rem]:row-start-auto">
                    ₱
                    {(r.payment?.amount ?? r.totalPrice).toLocaleString(
                      "en-PH",
                      { minimumFractionDigits: 2 },
                    )}
                    {!paymentView && (
                      <div className="text-xs font-normal text-muted-foreground">
                        {r.payment?.status ?? "No payment"}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="max-md:col-start-2 max-md:row-start-2 max-md:text-right @max-[20rem]:col-start-1 @max-[20rem]:row-start-auto">
                    <StatusBadge
                      status={
                        (paymentView ? r.payment?.status : r.status) ?? "—"
                      }
                    />
                    {paymentView &&
                      r.payment?.method === "Online" &&
                      ["Pending", "Failed"].includes(r.payment.status) &&
                      r.payment.currentAttempt?.state === "UNKNOWN" && (
                      <p className="mt-1 text-xs font-medium text-primary-text">Verify checkout</p>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {list.data && !queue.searching && !list.isError && (
        <QueuePagination page={queue.page} hasNext={list.data.hasNext} empty={!rows.length} />
      )}
      {id && (
        <RequestRecordDialog
          key={id}
          id={id}
          paymentView={paymentView}
          linkedHref={linkedRecordHref(paymentView, id, params.toString())}
          schedule={schedule}
          onClose={close}
        />
      )}
    </div>
  );
}
