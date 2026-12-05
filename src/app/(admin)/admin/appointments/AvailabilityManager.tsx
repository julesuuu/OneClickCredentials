"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  addMonths,
  endOfMonth,
  format,
  startOfMonth,
  subMonths,
} from "date-fns";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import {
  APPOINTMENT_MAX_DAYS,
  earliestBookableDate,
  latestBookableDate,
  parseDateOnly,
  todayKeyInManila,
  toLocalCalendarDate,
} from "@/lib/appointment-rules";
import { getAppointmentDates, setAppointmentDate } from "./actions";

export function AvailabilityManager() {
  const [month, setMonth] = useState(() =>
    startOfMonth(toLocalCalendarDate(todayKeyInManila())),
  );
  const [dates, setDates] = useState<Map<string, boolean>>(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [pendingDates, setPendingDates] = useState<Set<string>>(new Set());

  const loadMonth = useCallback(async (target: Date) => {
    setIsLoading(true);
    try {
      const rows = await getAppointmentDates(
        format(startOfMonth(target), "yyyy-MM-dd"),
        format(endOfMonth(target), "yyyy-MM-dd"),
      );
      setDates(new Map(rows.map((row) => [row.date, row.isOpen])));
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not load pickup dates",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMonth(month);
  }, [month, loadMonth]);

  const bookableFrom = useMemo(() => earliestBookableDate(), []);
  const bookableTo = useMemo(() => latestBookableDate(), []);

  const openCount = useMemo(
    () => Array.from(dates.values()).filter(Boolean).length,
    [dates],
  );

  const toggleDate = async (day: Date) => {
    const key = format(day, "yyyy-MM-dd");
    const selectedDate = parseDateOnly(key);

    if (pendingDates.has(key)) return;

    const current = dates.get(key) ?? false;
    const next = !current;

    if (
      next &&
      (selectedDate < bookableFrom || selectedDate > bookableTo)
    ) {
      toast.error("That date is outside the booking window.");
      return;
    }

    setDates((previous) => new Map(previous).set(key, next));
    setPendingDates((previous) => new Set(previous).add(key));

    try {
      await setAppointmentDate(key, next);
    } catch (error) {
      setDates((previous) => new Map(previous).set(key, current));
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
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Pickup Availability
        </h1>
        <p className="text-muted-foreground mt-1">
          Open the dates students can book. Dates more than{" "}
          <span className="font-medium">{APPOINTMENT_MAX_DAYS} days</span> out
          cannot be opened.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">
            {format(month, "MMMM yyyy")}
          </CardTitle>
          <div className="flex items-center gap-1">
            {isLoading && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-muted-foreground" />
            )}
            <Button
              variant="outline"
              size="icon"
              aria-label="Previous month"
              onClick={() => setMonth((current) => subMonths(current, 1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Next month"
              onClick={() => setMonth((current) => addMonths(current, 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Calendar
            month={month}
            onMonthChange={setMonth}
            onDayClick={(day) => {
              void toggleDate(day);
            }}
            modifiers={{
              open: (day) => dates.get(format(day, "yyyy-MM-dd")) === true,
              closed: (day) => {
                const key = format(day, "yyyy-MM-dd");
                const current = parseDateOnly(key);
                return (
                  current >= bookableFrom &&
                  current <= bookableTo &&
                  dates.get(key) !== true
                );
              },
              pending: (day) => pendingDates.has(format(day, "yyyy-MM-dd")),
            }}
            modifiersClassNames={{
              open: "bg-primary/10 text-primary font-semibold",
              closed: "text-muted-foreground line-through",
              pending: "opacity-50",
            }}
          />

          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm bg-primary/30" /> Open
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm bg-muted-foreground/30" />{" "}
              Closed
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm border border-dashed" /> Not
              bookable (more than {APPOINTMENT_MAX_DAYS} days out)
            </span>
          </div>

          <p className="text-sm text-muted-foreground">
            {openCount} open {openCount === 1 ? "date" : "dates"} this month.
            Click a date to toggle it.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
