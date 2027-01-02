"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PickupDemandNote } from "@/components/appointments/pickup-demand-note";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { PickupSlotPicker } from "@/components/appointments/pickup-slot-picker";
import { createAppointment } from "@/app/(student)/dashboard/appointments/actions";
import { formatDateOnly, toLocalCalendarDate } from "@/lib/appointment-rules";
import { PickupDatesNotice, usePickupDates } from "../../pickup-dates";
import type { FlowAppointment, RequestFlowData } from "./flow-types";

export function AppointmentStep({ flow }: { flow: RequestFlowData }) {
  const [date, setDate] = useState<Date | undefined>();
  const [preferredSlot, setSlot] = useState("AM");
  const [booked, setBooked] = useState<FlowAppointment | null>(
    flow.appointment?.status === "Scheduled" ? flow.appointment : null,
  );
  const [isPending, startTransition] = useTransition();
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const focusAfterBooking = useRef(false);

  useEffect(() => {
    if (booked && focusAfterBooking.current) {
      focusAfterBooking.current = false;
      resultHeading.current?.focus();
    }
  }, [booked]);

  const appointment = flow.appointment;
  const terminal = appointment?.status === "Completed";
  const dates = usePickupDates(!booked && !terminal);
  const openDates = dates.data;

  if (booked) {
    return (
      <Card>
        <CardHeader className="border-b border-border/70 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-full bg-sidebar-primary/10 text-sidebar-primary">
              <CheckCircle2 className="size-4" />
            </span>
            <CardTitle as="h2" ref={resultHeading} tabIndex={-1}>
              Appointment booked
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-5 pt-2">
          <div className="space-y-1.5 rounded-lg bg-secondary p-4">
            <p className="font-mono text-xs tabular-nums text-muted-foreground">
              {flow.request.referenceNumber}
            </p>
            <p className="text-base font-semibold tabular-nums text-foreground">
              {formatDateOnly(booked.date, {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </p>
            <p className="text-sm text-muted-foreground">
              {booked.timeSlot === "AM"
                ? "AM Session (8:00 - 12:00)"
                : "PM Session (1:00 - 5:00)"}
            </p>
          </div>
          <div className="flex flex-col gap-2 @min-[26rem]/flow:flex-row @min-[26rem]/flow:justify-center">
            <Button asChild variant="outline" className="min-h-11 w-full sm:min-h-10 sm:w-auto">
              <Link href="/dashboard/transactions">Manage pickup</Link>
            </Button>
            <Button asChild className="min-h-11 w-full sm:min-h-10 sm:w-auto">
              <Link href="/dashboard">Back to dashboard</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (terminal) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          This appointment is completed and can no longer be changed.
        </CardContent>
      </Card>
    );
  }

  const firstDate = openDates?.keys().next().value;
  if (dates.isError || !openDates || !firstDate) {
    return (
      <Card>
        <CardContent className="space-y-4 py-8 text-center">
          <PickupDatesNotice query={dates} />
          <Button asChild variant="outline" className="w-full sm:w-auto">
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const day = date
    ? openDates.get(format(date, "yyyy-MM-dd"))
    : undefined;
  const slot = day && !day.slots.includes(preferredSlot) ? day.slots[0] : preferredSlot;

  const handleConfirm = () => {
    if (!date || !day || isPending) return;
    startTransition(async () => {
      try {
        const created = await createAppointment(
          flow.request.id,
          format(date, "yyyy-MM-dd"),
          slot,
        );
        focusAfterBooking.current = true;
        setBooked({
          id: created.id,
          date: format(date, "yyyy-MM-dd"),
          timeSlot: slot,
          status: created.status,
        });
        toast.success("Appointment booked");
      } catch (error) {
        void dates.refetch();
        toast.error(
          error instanceof Error ? error.message : "Could not book appointment",
        );
      }
    });
  };

  return (
    <Card>
      <CardHeader className="border-b border-border/70 pb-4">
        <CardTitle as="h2">Choose a pickup date</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 pt-2">
        {appointment?.status === "No-show" && (
          <div className="rounded-lg border border-border/70 bg-muted/30 p-4 text-sm">
            <p className="font-medium">
              Your previous appointment was marked as no-show.
            </p>
            <p className="mt-1 text-muted-foreground">
              You missed your pickup on{" "}
              {formatDateOnly(appointment.date, {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
              })}{" "}
              ({appointment.timeSlot} session). Choose a new date below to
              rebook.
            </p>
          </div>
        )}
        <div className="flex justify-center @container/pickup @max-[16rem]/flow:-mx-1.5">
          <Calendar
            className="rounded-lg border border-border/70 bg-muted/15 p-3"
            mode="single"
            defaultMonth={toLocalCalendarDate(firstDate)}
            selected={date}
            onSelect={setDate}
            disabled={(day) =>
              isPending || !openDates.has(format(day, "yyyy-MM-dd"))
            }
          />
        </div>

        <PickupSlotPicker
          value={slot}
          onValueChange={setSlot}
          available={day?.slots}
          disabled={!day || isPending}
        />
        <PickupDemandNote busy={day?.busySlots.includes(slot) ?? false} />

        {date && day && (
          <p
            role="status"
            className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2 text-center text-sm text-foreground"
          >
            {flow.request.documentSummary} ·{" "}
            <span className="font-medium">
              {format(date, "EEEE, MMMM d, yyyy")}
            </span>{" "}
            · {slot}
          </p>
        )}

        <div className="flex justify-end border-t border-border/70 pt-4">
          <Button
            className="min-h-11 w-full sm:min-h-10 sm:w-auto"
            onClick={handleConfirm}
            disabled={!day || isPending}
          >
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isPending ? "Booking…" : "Confirm appointment"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
