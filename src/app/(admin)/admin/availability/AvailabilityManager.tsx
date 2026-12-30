"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import { endOfMonth, format, startOfMonth } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import type { DayButton } from "react-day-picker";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Calendar, CalendarDayButton } from "@/components/ui/calendar";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  ClosureDecision,
  ClosureReview,
} from "../appointments/close-date";
import { ClosureDialog } from "./ClosureDialog";
import {
  APPOINTMENT_MAX_DAYS,
  earliestBookableDate,
  isWithinBookingWindow,
  latestBookableDate,
  parseDateOnly,
  todayKeyInManila,
  toLocalCalendarDate,
} from "@/lib/appointment-rules";
import {
  getAppointmentDates,
  setAppointmentDate,
} from "../appointments/actions";

function AvailabilityDayButton(props: ComponentProps<typeof DayButton>) {
  const { day, modifiers, ...rest } = props;
  const states = modifiers as unknown as Record<string, boolean | undefined>;
  const isOpen = states.open === true;
  const beyond = states.beyond === true;
  const pending = states.pending === true;
  const retained = states.retained === true;
  const baseLabel = rest["aria-label"] ?? format(day.date, "PPP");
  const stateLabel = pending
    ? "saving"
    : retained
      ? "closed with scheduled pickups, activate to review"
      : beyond || rest.disabled
        ? "not bookable"
        : isOpen
          ? "open, activate to close"
          : "closed, activate to open";

  return (
    <CalendarDayButton
      day={day}
      modifiers={modifiers}
      {...rest}
      aria-label={`${baseLabel}, ${stateLabel}`}
      aria-pressed={isOpen}
      aria-disabled={pending || undefined}
      data-retained={retained || undefined}
      className="relative rounded-md tabular-nums aria-pressed:bg-primary aria-pressed:font-semibold aria-pressed:text-primary-foreground aria-pressed:hover:text-primary-foreground data-retained:after:absolute data-retained:after:bottom-0.5 data-retained:after:size-1.5 data-retained:after:rounded-full data-retained:after:bg-primary"
    />
  );
}

export function AvailabilityManager() {
  const queryClient = useQueryClient();
  const [month, setMonth] = useState(() =>
    startOfMonth(toLocalCalendarDate(todayKeyInManila())),
  );
  const [dates, setDates] = useState<
    Map<string, "open" | "closed" | "retained">
  >(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const unavailable = isLoading || loadFailed;
  const [pendingDates, setPendingDates] = useState<Set<string>>(new Set());
  const [saveMessage, setSaveMessage] = useState("");
  const [review, setReview] = useState<
    ClosureReview & { day: Date; changed: boolean }
  >();
  const loadSequence = useRef(0);

  const loadMonth = useCallback(async (target: Date) => {
    const sequence = ++loadSequence.current;
    setIsLoading(true);
    setLoadFailed(false);
    try {
      const rows = await getAppointmentDates(
        format(startOfMonth(target), "yyyy-MM-dd"),
        format(endOfMonth(target), "yyyy-MM-dd"),
      );
      if (sequence !== loadSequence.current) return;
      setDates(
        new Map(
          rows.map((row) => [
            row.date,
            row.isOpen ? "open" : row.hasPickups ? "retained" : "closed",
          ]),
        ),
      );
    } catch {
      if (sequence !== loadSequence.current) return;
      setLoadFailed(true);
    } finally {
      if (sequence === loadSequence.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMonth(month);
  }, [month, loadMonth]);

  const bookableFrom = useMemo(() => earliestBookableDate(), []);
  const bookableTo = useMemo(() => latestBookableDate(), []);

  const openCount = useMemo(
    () => Array.from(dates.values()).filter((state) => state === "open").length,
    [dates],
  );

  const toggleDate = async (day: Date, decision?: ClosureDecision) => {
    const key = format(day, "yyyy-MM-dd");
    const selectedDate = parseDateOnly(key);

    if (pendingDates.has(key) || unavailable) return;

    const state = dates.get(key);
    const next = decision
      ? decision.mode === "reopen"
      : state === "retained"
        ? "review"
        : state !== "open";

    if (
      next === true &&
      (selectedDate < bookableFrom || selectedDate > bookableTo)
    ) {
      return;
    }

    const sequence = loadSequence.current;
    setPendingDates((previous) => new Set(previous).add(key));

    try {
      const result = await setAppointmentDate(key, next, decision);
      if (result.success && result.cancelled) {
        for (const key of ["admin-appointments", "admin-record", "admin-requests", "admin-lookup"]) {
          void queryClient.invalidateQueries({ queryKey: [key] });
        }
      }
      if (sequence !== loadSequence.current) return;
      if (!result.success) {
        setReview({ ...result, day, changed: !!decision });
        return;
      }
      const label = format(day, "PPP");
      const message = result.cancelled
        ? `Cancelled ${result.cancelled} pickup${result.cancelled === 1 ? "" : "s"} for ${label}. ` +
          "Check email status in each request’s cancellation history."
        : `${label} is ${result.isOpen ? "open" : "closed"} to new bookings.`;
      if (decision) setReview(undefined);
      if (
        (decision || next === "review") &&
        !result.cancelled &&
        !result.hasPickups
      ) {
        toast.info(`No scheduled pickups remain. ${message}`);
      } else if (decision) toast.success(message);
      setDates((previous) =>
        new Map(previous).set(
          key,
          result.isOpen ? "open" : result.hasPickups ? "retained" : "closed",
        ),
      );
      setSaveMessage(message);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update that date",
      );
    } finally {
      setPendingDates((previous) => {
        const next = new Set(previous);
        next.delete(key);
        return next;
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="mx-auto w-full max-w-md text-center">
        <h1 className="text-3xl font-bold tracking-tight">Availability</h1>
        <p className="mt-1 text-sm text-balance text-muted-foreground">
          Select a date to open or close it for pickup. Only dates within the
          next <span className="font-medium">{APPOINTMENT_MAX_DAYS} days</span>{" "}
          can be opened.
        </p>
      </div>

      <Card className="mx-auto w-full max-w-md">
        <CardContent className="flex flex-col items-center space-y-4 px-4 min-[400px]:px-6">
          <Calendar
            showOutsideDays={false}
            className="p-0 [--cell-size:1.75rem] min-[360px]:[--cell-size:2.25rem] min-[400px]:p-2 sm:[--cell-size:2.5rem]"
            classNames={{
              weekdays: "flex gap-1",
              week: "mt-2 flex w-full gap-1",
              disabled: "text-muted-foreground",
            }}
            components={{ DayButton: AvailabilityDayButton }}
            disabled={
              unavailable
                ? () => true
                : (day) => {
                    const key = format(day, "yyyy-MM-dd");
                    const current = parseDateOnly(key);
                    return (
                      (current < bookableFrom || current > bookableTo) &&
                      dates.get(key) !== "open" &&
                      dates.get(key) !== "retained"
                    );
                  }
            }
            month={month}
            onMonthChange={setMonth}
            onDayClick={(day) => {
              void toggleDate(day);
            }}
            modifiers={{
              open: (day) =>
                !unavailable && dates.get(format(day, "yyyy-MM-dd")) === "open",
              retained: (day) =>
                !unavailable &&
                dates.get(format(day, "yyyy-MM-dd")) === "retained",
              closed: (day) => {
                if (unavailable) return false;
                const key = format(day, "yyyy-MM-dd");
                const current = parseDateOnly(key);
                return (
                  current >= bookableFrom &&
                  current <= bookableTo &&
                  dates.get(key) !== "open" &&
                  dates.get(key) !== "retained"
                );
              },
              beyond: (day) => {
                if (unavailable) return false;
                const key = format(day, "yyyy-MM-dd");
                const current = parseDateOnly(key);
                return (
                  (current < bookableFrom || current > bookableTo) &&
                  dates.get(key) !== "open" &&
                  dates.get(key) !== "retained"
                );
              },
              pending: (day) => pendingDates.has(format(day, "yyyy-MM-dd")),
            }}
            modifiersClassNames={{
              open: "rounded-md bg-primary text-primary-foreground",
              closed: "rounded-md bg-muted text-foreground line-through",
              retained: "rounded-md bg-muted text-foreground",
              beyond: "rounded-md border border-dashed text-muted-foreground",
              pending: "opacity-50",
            }}
          />

          <div className="flex w-full flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t pt-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-2">
              <span className="h-3.5 w-3.5 shrink-0 rounded-[4px] bg-primary" />{" "}
              Open
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3.5 w-3.5 shrink-0 rounded-[4px] bg-muted" />{" "}
              Closed
            </span>
            {!unavailable &&
              Array.from(dates.values()).includes("retained") && (
                <span className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-primary" />
                  Closed with pickups
                </span>
              )}
            <span className="flex items-center gap-2">
              <span className="h-3.5 w-3.5 shrink-0 rounded-[4px] border border-dashed" />{" "}
              Not bookable
            </span>
          </div>

          {loadFailed ? (
            <div className="space-y-2 text-center text-sm">
              <p role="alert">
                Could not load availability for {format(month, "MMMM yyyy")}.
              </p>
              <Button variant="outline" onClick={() => void loadMonth(month)}>
                Try again
              </Button>
            </div>
          ) : (
            <div className="flex min-h-5 w-full items-center justify-center text-sm text-muted-foreground">
              {isLoading ? (
                <>
                  <span className="sr-only" role="status">
                    Loading pickup dates…
                  </span>
                  <Skeleton aria-hidden="true" className="h-4 w-40" />
                </>
              ) : (
                <span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {openCount}
                  </span>{" "}
                  open {openCount === 1 ? "date" : "dates"} this month
                </span>
              )}
              <span className="sr-only" role="status">
                {saveMessage}
              </span>
            </div>
          )}
        </CardContent>
      </Card>
      {review && (
        <ClosureDialog
          key={review.version}
          review={review}
          canReopen={isWithinBookingWindow(
            parseDateOnly(format(review.day, "yyyy-MM-dd")),
          )}
          pending={pendingDates.has(format(review.day, "yyyy-MM-dd"))}
          dismiss={() => setReview(undefined)}
          confirm={(choice) => void toggleDate(review.day, choice)}
        />
      )}
    </div>
  );
}
