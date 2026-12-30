"use client";

import { useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { StatusFilter } from "../status-filter";
import { updateWorkspaceParams } from "../workspace-links";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Calendar, CalendarCog, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "../status-badge";
import { Input } from "@/components/ui/input";
import {
  earliestBookableDate,
  formatDateOnly,
  startOfUtcDay,
} from "@/lib/appointment-rules";
import { getVisibleAdminPageHeading } from "@/lib/admin-page-heading";
import { summarizeDocuments } from "@/lib/request-documents";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { QueuePagination, updateFilters, useQueueSearch } from "../queue-pagination";
import { AdminTableSkeleton } from "../admin-table-skeleton";
import {
  getAdminAppointment,
  getAppointmentPage,
  getPickupWorkload,
  type AppointmentWithRelations,
} from "./actions";

const loadAppointment = () =>
  import("./AppointmentDetailDialog").then((m) => m.AppointmentDetailDialog);
const AppointmentDetailDialog = dynamic(loadAppointment, {
  loading: () => <p role="status">Loading appointment…</p>,
});
const preloadAppointment = () => void loadAppointment().catch(() => undefined);

type StatusFilter =
  | "all"
  | "Scheduled"
  | "Overdue"
  | "Completed"
  | "No-show"
  | "Cancelled";

const filterOptions: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "Scheduled", label: "Scheduled" },
  { value: "Overdue", label: "Overdue" },
  { value: "Completed", label: "Completed" },
  { value: "No-show", label: "No-show" },
  { value: "Cancelled", label: "Cancelled" },
];

function isOverdue(appointment: Pick<AppointmentWithRelations, "date" | "status">): boolean {
  if (appointment.status !== "Scheduled") return false;
  const today = earliestBookableDate();
  const date = startOfUtcDay(new Date(appointment.date));
  return date < today;
}

function EmptyState() {
  return (
    <Card>
      <CardContent className="pt-6 text-center py-10">
        <Calendar className="mx-auto mb-3 size-7 text-muted-foreground" />
        <h2 className="text-base font-semibold">No appointments yet</h2>
        <p className="text-muted-foreground mt-2">
          When students book pickup appointments, they&apos;ll appear here.
        </p>
      </CardContent>
    </Card>
  );
}

function NoMatchesState({ onClear }: { onClear: () => void }) {
  return (
    <Card>
      <CardContent className="pt-6 text-center py-10">
        <p className="text-muted-foreground">
          No appointments match the current filters.
        </p>
        <Button variant="outline" className="mt-4" onClick={onClear}>
          Clear filters
        </Button>
      </CardContent>
    </Card>
  );
}

export default function AppointmentsManager() {
  const params = useSearchParams();
  const search = params.get("q") ?? "";
  const date = params.get("date") ?? "";
  const review = params.get("review") === "1";
  const slotParam = params.get("slot");
  const slot = slotParam === "AM" || slotParam === "PM" || slotParam === "Other"
    ? slotParam : undefined;
  const sort = params.get("sort") === "earliest" ? "earliest" : "latest";
  const booking = params.get("booking");
  const filter =
    filterOptions.find((o) => o.value === params.get("status"))?.value ?? "all";
  const setSearch = (q: string) => updateFilters({ q });
  const setFilter = (status: string) => updateFilters({ status, review: null });
  const setSelected = (item: { id: string } | null) =>
    updateWorkspaceParams({ booking: item?.id ?? null }, !booking);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const rowIndex = useRef(0);
  const previousBooking = useRef<string | null>(null);

  useEffect(() => {
    if (previousBooking.current && !booking) {
      requestAnimationFrame(() => {
        const links = document.querySelectorAll<HTMLButtonElement>(
          "[data-appointment-link]",
        );
        const target = opener.current?.isConnected
          ? opener.current
          : links[Math.min(rowIndex.current, links.length - 1)];
        (target ?? getVisibleAdminPageHeading(heading.current))?.focus({ preventScroll: true });
      });
    }
    previousBooking.current = booking;
  }, [booking]);

  const queue = useQueueSearch();
  const filters = {
    page: queue.page, search: queue.search, date, status: filter, sort, review, slot,
  } as const;
  const {
    data: appointments,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["admin-appointments", filters],
    queryFn: () => getAppointmentPage(filters),
    enabled: !queue.searching,
  });

  const filtered = appointments?.rows ?? [];
  const workload = useQuery({
    queryKey: ["admin-appointments", "workload", date, slot],
    queryFn: () => getPickupWorkload({ date, slot }),
    enabled: !!date,
  });
  const detail = useQuery({
    queryKey: ["admin-appointments", "detail", booking],
    queryFn: () => getAdminAppointment(booking!),
    enabled: !!booking,
  });
  const selected = detail.data ?? null;

  return (
    <div className="space-y-5">
      <h1
        ref={heading}
        data-admin-page-heading=""
        tabIndex={-1}
        className="text-3xl font-bold tracking-tight"
      >
        Appointments
      </h1>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:max-w-md sm:flex-[1_1_12rem]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search appointments"
            placeholder="Search by name, student number, or reference..."
            value={search}
            maxLength={320}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <StatusFilter
          options={filterOptions}
          value={filter}
          onChange={setFilter}
        />
        <Input
          aria-label="Pickup date"
          type="date"
          className="w-40"
          value={date}
          onChange={(e) => updateFilters({ date: e.target.value })}
        />
        {date && (
          <div role="group" aria-label="Pickup session" className="flex gap-1">
            {(["All", "AM", "PM"] as const).map((session) => {
              const active = (slot ?? "All") === session;
              return (
                <Button
                  key={session}
                  variant={active ? "secondary" : "outline"}
                  aria-pressed={active}
                  onClick={() => updateFilters({ slot: session === "All" ? null : session })}
                >
                  {session}
                </Button>
              );
            })}
          </div>
        )}
        <Button
          variant={review ? "secondary" : "outline"}
          aria-pressed={review}
          onClick={() => updateFilters({ review: review ? null : "1", status: "Scheduled" })}
        >
          Needs pickup review
        </Button>
        {slot && (!date || slot === "Other") && (
          <Button variant="secondary" onClick={() => updateFilters({ slot: null })}>
            {slot === "Other" ? "Other slots" : `${slot} only`} · Clear
          </Button>
        )}
        <Button variant="outline" className="min-h-11 sm:ml-auto" asChild>
          <Link href="/admin/availability">
            <CalendarCog className="h-4 w-4" />
            Manage availability
          </Link>
        </Button>
      </div>

      {date && (
        <section aria-label="Daily workload" aria-live="polite" className="space-y-1 text-sm">
          {workload.isError ? (
            <Button variant="outline" onClick={() => workload.refetch()}>
              Could not load daily workload · Retry
            </Button>
          ) : workload.data ? (
            <>
              <div className="flex flex-wrap gap-x-5 gap-y-1">
                <h2 className="font-semibold">
                  {formatDateOnly(date)} · {slot ?? "All sessions"}
                </h2>
                <span>Scheduled: {workload.data.scheduled}</span>
                <span>Completed: {workload.data.completed}</span>
                <span>Cancellation events: {workload.data.cancellations}</span>
              </div>
              <p className="text-muted-foreground">
                Each cancellation counts separately, even after rebooking.
                {workload.data.incompleteHistory && " Earlier cancellations may be missing."}
              </p>
            </>
          ) : <p>Loading daily workload…</p>}
        </section>
      )}
      {booking && detail.isError && (
        <Button onClick={() => detail.refetch()}>Could not load booking · Retry</Button>
      )}
      {booking && detail.isSuccess && !selected && (
        <p>Booking not found.</p>
      )}
      {isError ? (
        <Button onClick={() => refetch()}>
          Could not load schedule · Retry
        </Button>
      ) : isLoading || queue.searching ? (
        <AdminTableSkeleton label="Loading appointments…" />
      ) : !filtered.length && queue.page > 1 ? (
        <p role="status">No more results on this page.</p>
      ) : !filtered.length && !search && !date && !review && !slot && filter === "all" ? (
        <EmptyState />
      ) : filtered.length === 0 ? (
        <NoMatchesState
          onClear={() => {
            updateFilters({ q: null, status: null, date: null, review: null, slot: null });
          }}
        />
      ) : (
        <div className="@container overflow-hidden rounded-lg border bg-card">
          <Table className="@max-2xl:block">
            <TableHeader className="@max-2xl:block">
              <TableRow className="@max-2xl:block">
                <TableHead
                  className="@max-2xl:block @max-2xl:h-auto"
                  aria-sort={sort === "earliest" ? "ascending" : "descending"}
                >
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center gap-1 rounded-sm font-medium hover:underline focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none @2xl:min-h-8"
                    onClick={() =>
                      updateFilters({
                        sort: sort === "earliest" ? null : "earliest",
                      })
                    }
                    aria-label={`Sort by date: ${sort} first`}
                  >
                    Date
                    <span aria-hidden>{sort === "earliest" ? "↑" : "↓"}</span>
                  </button>
                </TableHead>
                <TableHead className="@max-2xl:sr-only">Time</TableHead>
                <TableHead className="@max-2xl:sr-only">Student</TableHead>
                <TableHead className="@max-2xl:sr-only">Document</TableHead>
                <TableHead className="@max-2xl:sr-only">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="@max-2xl:block">
              {filtered.map((a, index) => {
                const overdue = isOverdue(a);
                const profile = a.documentRequest.user.studentProfile;
                return (
                  <TableRow
                    key={a.id}
                    onMouseEnter={preloadAppointment}
                    onFocus={preloadAppointment}
                    onClick={(event) => {
                      if ((event.target as HTMLElement).closest("button"))
                        return;
                      rowIndex.current = index;
                      opener.current =
                        event.currentTarget.querySelector<HTMLButtonElement>(
                          "[data-appointment-link]",
                        );
                      setSelected(a);
                    }}
                    className={`cursor-pointer focus-within:bg-accent @max-2xl:grid @max-2xl:grid-cols-[auto_minmax(0,1fr)_auto] @max-2xl:items-center @max-2xl:p-2 ${
                      overdue ? "border-l-4 border-l-destructive" : ""
                    }`}
                  >
                    <TableCell className="font-medium">
                      {formatDateOnly(a.date, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </TableCell>
                    <TableCell className="text-sm font-semibold">
                      {a.timeSlot === "AM" ? "AM" : "PM"}
                    </TableCell>
                    <TableCell className="whitespace-normal wrap-anywhere @max-2xl:col-span-full @2xl:min-w-36 @2xl:max-w-60">
                      <div className="font-medium">
                        {profile?.fullName ?? "—"}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {profile?.studentNumber ?? a.documentRequest.user.email}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-normal wrap-anywhere @max-2xl:col-span-full @max-2xl:py-0 @2xl:min-w-40 @2xl:max-w-80">
                      <div>
                        {summarizeDocuments(
                          a.documentRequest.items.map(
                            (item) => item.documentType.name,
                          ),
                        )}
                      </div>
                      <div className="font-mono text-xs text-muted-foreground">
                        <button
                          className="min-h-11 max-w-full rounded-sm text-left text-primary-text underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring @2xl:min-h-8"
                          data-appointment-link
                          onClick={(event) => {
                            event.stopPropagation();
                            opener.current = event.currentTarget;
                            rowIndex.current = index;
                            setSelected(a);
                          }}
                        >
                          {a.documentRequest.referenceNumber}
                        </button>
                      </div>
                    </TableCell>
                    <TableCell className="@max-xs:col-span-full @xs:@max-2xl:col-start-3 @xs:@max-2xl:row-start-1">
                      <div className="flex flex-wrap items-center gap-2 @max-2xl:justify-end">
                        <StatusBadge status={a.status} />
                        {overdue && (
                          <Badge
                            variant="destructive"
                            className="gap-1"
                            aria-label="Overdue"
                          >
                            <AlertTriangle className="h-3 w-3" />
                            Overdue
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {appointments && !queue.searching && !isError && (
        <QueuePagination page={queue.page} hasNext={appointments.hasNext} empty={!filtered.length} />
      )}
      {selected && (
        <AppointmentDetailDialog
          key={`${selected.id}:${new Date(selected.updatedAt).getTime()}`}
          appointment={selected}
          open
          onOpenChange={(open) => {
            if (!open) setSelected(null);
          }}
        />
      )}
    </div>
  );
}
