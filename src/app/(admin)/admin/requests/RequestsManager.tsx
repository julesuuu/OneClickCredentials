"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
import { StatusFilter } from "../status-filter";
import { scheduleHref, updateWorkspaceParams } from "../workspace-links";
import { getAllRequests } from "./actions";
import { RequestRecordDialog } from "./RequestRecordDialog";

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
  const router = useRouter();
  const requestedView = params.get("view");
  const view =
    requestedView === "review" || requestedView === "history"
      ? requestedView
      : "all";
  const paymentView = view !== "all";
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
  rows.sort((a, b) => {
    const aTime = new Date(
      paymentView && a.payment ? a.payment.createdAt : a.createdAt,
    ).getTime();
    const bTime = new Date(
      paymentView && b.payment ? b.payment.createdAt : b.createdAt,
    ).getTime();
    return sort === "oldest" ? aTime - bTime : bTime - aTime;
  });

  const columns = [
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
        ref={heading}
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
      <div className="flex flex-wrap items-center gap-3">
        <Input
          aria-label="Search requests"
          placeholder="Search by reference, student name or number"
          className="max-w-md"
          value={search}
          onChange={(e) => updateWorkspaceParams({ q: e.target.value })}
        />
        {view !== "review" && (
          <StatusFilter
            options={[
              { value: "", label: "All" },
              ...statuses.map((s) => ({ value: s, label: s })),
            ]}
            value={status}
            onChange={(value) => updateWorkspaceParams({ status: value })}
          />
        )}
      </div>
      {list.isError ? (
        <Button variant="outline" onClick={() => list.refetch()}>
          Could not load queue · Retry
        </Button>
      ) : list.isLoading ? (
        <p role="status">Loading queue…</p>
      ) : (
        <div className="rounded-md border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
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
                        heading === "Documents" || heading === "Date"
                          ? "hidden md:table-cell"
                          : undefined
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
                          Date
                          <span aria-hidden>
                            {sort === "oldest" ? "↑" : "↓"}
                          </span>
                        </button>
                      ) : (
                        heading
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r, index) => (
                <TableRow
                  key={r.id}
                  className="cursor-pointer hover:bg-muted/40"
                  onClick={(event) => {
                    if ((event.target as HTMLElement).closest("button")) return;
                    event.currentTarget
                      .querySelector<HTMLButtonElement>(
                        "button[data-record-link]",
                      )
                      ?.click();
                  }}
                >
                  <TableCell>
                    <button
                      className="font-mono text-xs underline md:text-sm"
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
                  <TableCell className="max-w-28 text-xs whitespace-normal md:max-w-none md:text-sm md:whitespace-nowrap">
                    {r.user.studentProfile?.fullName ?? r.user.email}
                    <div className="text-xs text-muted-foreground">
                      {r.user.studentProfile?.studentNumber}
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {summarizeDocuments(
                      r.items.map((i) => i.documentType.name),
                    )}
                  </TableCell>
                  <TableCell className="text-xs tabular-nums md:text-sm">
                    ₱
                    {(paymentView && r.payment
                      ? r.payment.amount
                      : r.totalPrice
                    ).toLocaleString()}
                  </TableCell>
                  {paymentView && (
                    <>
                      <TableCell>{r.payment?.method}</TableCell>
                      <TableCell>{r.payment?._count.uploads || "—"}</TableCell>
                    </>
                  )}
                  <TableCell>
                    <StatusBadge
                      status={
                        (paymentView ? r.payment?.status : r.status) ?? "—"
                      }
                    />
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {new Date(
                      paymentView && r.payment
                        ? r.payment.createdAt
                        : r.createdAt,
                    ).toLocaleDateString("en-PH", {
                      timeZone: "Asia/Manila",
                    })}
                  </TableCell>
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
      {id && (
        <RequestRecordDialog
          key={id}
          id={id}
          schedule={schedule}
          onClose={close}
        />
      )}
    </div>
  );
}
