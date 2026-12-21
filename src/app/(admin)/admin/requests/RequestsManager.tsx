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
import { getAllRequests } from "./actions";
import { RequestRecordDialog } from "./RequestRecordDialog";

const dateKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" });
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
  const list = useQuery({
    queryKey: ["admin-requests", view],
    queryFn: () => getAllRequests(view),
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

  const data = list.data ?? [];
  const pending = data.filter((r) => r.payment?.status === "Pending");
  const methods =
    view === "history"
      ? [
          ...new Set(
            [method, ...data.map((r) => r.payment?.method ?? "")].filter(
              Boolean,
            ),
          ),
        ].sort()
      : [];
  const created = (r: (typeof data)[number]) =>
    new Date(paymentView && r.payment ? r.payment.createdAt : r.createdAt);
  const rows = data.filter((r) => {
    if (date && dateKey.format(created(r)) !== date) return false;
    if (method && method !== r.payment?.method) return false;
    if (
      view !== "review" &&
      status &&
      (paymentView ? r.payment?.status : r.status) !== status
    )
      return false;
    return [
      r.referenceNumber,
      r.payment?.referenceNumber,
      r.user.studentProfile?.fullName,
      r.user.studentProfile?.studentNumber,
      r.user.email,
    ].some((value) =>
      value?.toLowerCase().includes(search.trim().toLowerCase()),
    );
  });
  rows.sort((a, b) => {
    const aTime = created(a).getTime();
    const bTime = created(b).getTime();
    return sort === "oldest" ? aTime - bTime : bTime - aTime;
  });

  const columns = [
    "Date",
    "Student",
    paymentView ? "Method" : "Documents",
    paymentView ? "Amount" : "Payment",
    "Status",
  ];
  const filtered = search || date || method || (view !== "review" && status);
  const clearFilters = () =>
    updateWorkspaceParams({
      q: null,
      date: null,
      status: null,
      method: null,
      view: paymentView ? view : null,
    });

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
              ? "Review payments and verify receipts"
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
        <nav aria-label="Payment views" className="flex gap-4 border-b text-sm sm:gap-6">
          {Object.entries({
            review: "Needs review",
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
                updateWorkspaceParams({
                  view: key,
                  method: null,
                  status: null,
                  request: null,
                  schedule: null,
                })
              }
            >
              {label}
              {key === "review" && list.data && (
                <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-foreground">
                  {pending.length}
                </span>
              )}
            </button>
          ))}
        </nav>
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
            onChange={(e) => updateWorkspaceParams({ q: e.target.value })}
          />
        </div>
        {view !== "review" && (
          <StatusFilter
            options={[
              { value: "", label: "All" },
              ...statuses.map((s) => ({ value: s, label: s })),
            ]}
            value={status}
            onChange={(value) =>
              updateWorkspaceParams({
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
                updateWorkspaceParams({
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
            onChange={(e) => updateWorkspaceParams({ date: e.target.value })}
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
      ) : list.isLoading ? (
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
      ) : !rows.length ? (
        <div
          role="status"
          className="space-y-3 rounded-lg border bg-card px-4 py-10 text-center"
        >
          <h2 className="font-semibold">
            {filtered
              ? "No matching records"
              : view === "review"
                ? "No payments waiting for review"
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
        <div className="overflow-hidden rounded-lg border bg-card">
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
                            updateWorkspaceParams({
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
                  className="cursor-pointer focus-within:bg-accent max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center max-md:p-2"
                  onClick={(event) => {
                    if ((event.target as HTMLElement).closest("button")) return;
                    event.currentTarget
                      .querySelector<HTMLButtonElement>(
                        "button[data-record-link]",
                      )
                      ?.click();
                  }}
                >
                  <TableCell className="font-medium max-md:col-span-2 max-md:text-xs max-md:text-muted-foreground">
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
                  <TableCell className="min-w-0 whitespace-normal wrap-anywhere max-md:col-start-1 max-md:row-start-3">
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
                      {paymentView
                        ? r.payment?.referenceNumber || r.referenceNumber
                        : r.referenceNumber}
                    </button>
                    {paymentView && !!r.payment?._count.uploads && (
                      <div className="text-xs text-muted-foreground">
                        {r.payment._count.uploads}{" "}
                        {r.payment._count.uploads === 1
                          ? "receipt"
                          : "receipts"}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums max-md:col-start-2 max-md:row-start-3">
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
                  <TableCell className="max-md:col-start-2 max-md:row-start-2 max-md:text-right">
                    <StatusBadge
                      status={
                        (paymentView ? r.payment?.status : r.status) ?? "—"
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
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
