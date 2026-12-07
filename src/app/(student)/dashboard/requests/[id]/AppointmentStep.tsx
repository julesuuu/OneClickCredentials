"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Calendar as CalendarIcon, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PickupDemandNote } from "@/components/appointments/pickup-demand-note";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { createAppointment } from "@/app/(student)/dashboard/appointments/actions";
import { formatDateOnly } from "@/lib/appointment-rules";
import { getAvailableAppointmentDates } from "../flow-actions";
import type { FlowAppointment, RequestFlowData } from "./flow-types";

export function AppointmentStep({ flow }: { flow: RequestFlowData }) {
  const [openDates, setOpenDates] = useState<Map<string, string[]>>(new Map());
  const [datesLoaded, setDatesLoaded] = useState(false);
  const [date, setDate] = useState<Date | undefined>();
  const [slot, setSlot] = useState("AM");
  const [booked, setBooked] = useState<FlowAppointment | null>(
    flow.appointment?.status === "Scheduled" ? flow.appointment : null,
  );
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    getAvailableAppointmentDates()
      .then((rows) => {
        if (cancelled) return;
        setOpenDates(new Map(rows.map((row) => [row.date, row.busySlots])));
      })
      .catch(() => {
        if (!cancelled) toast.error("Could not load pickup dates");
      })
      .finally(() => {
        if (!cancelled) setDatesLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const appointment = flow.appointment;
  const terminal =
    appointment && ["Completed", "No-show"].includes(appointment.status);

  if (booked) {
    return (
      <Card>
        <CardHeader className="border-b border-border/70 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="size-4" />
            </span>
            <CardTitle>Appointment booked</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-5 pt-2">
          <div className="space-y-1 rounded-lg border border-border/70 bg-muted/30 p-4">
            <p className="font-mono text-xs tabular-nums text-muted-foreground">
              {flow.request.referenceNumber}
            </p>
            <p className="text-sm font-semibold text-foreground">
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
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" className="min-h-11 sm:min-h-10">
              <Link
                href={`/dashboard/transactions#application-${flow.request.id}`}
              >
                Manage pickup
              </Link>
            </Button>
            <Button asChild className="min-h-11 sm:min-h-10">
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
          This appointment is {appointment!.status.toLowerCase()} and can no
          longer be changed.
        </CardContent>
      </Card>
    );
  }

  if (!datesLoaded) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading pickup dates…
        </CardContent>
      </Card>
    );
  }

  if (openDates.size === 0) {
    return (
      <Card>
        <CardContent className="space-y-4 py-8 text-center">
          <CalendarIcon className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            No pickup dates are open yet. Please check back later.
          </p>
          <Button asChild variant="outline">
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const busySlots = date
    ? openDates.get(format(date, "yyyy-MM-dd"))
    : undefined;

  const handleConfirm = () => {
    if (!date) return;
    startTransition(async () => {
      try {
        const created = await createAppointment(
          flow.request.id,
          format(date, "yyyy-MM-dd"),
          slot,
        );
        setBooked({
          id: created.id,
          date: format(date, "yyyy-MM-dd"),
          timeSlot: slot,
          status: created.status,
        });
        toast.success("Appointment booked");
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not book appointment",
        );
      }
    });
  };

  return (
    <Card>
      <CardHeader className="border-b border-border/70 pb-4">
        <CardTitle>Choose a pickup date</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 pt-2">
        <div className="flex justify-center">
          <Calendar
            className="rounded-lg border border-border/70 bg-muted/15 p-3"
            mode="single"
            selected={date}
            onSelect={setDate}
            disabled={(day) => !openDates.has(format(day, "yyyy-MM-dd"))}
          />
        </div>

        <RadioGroup
          className="mx-auto grid w-full max-w-md gap-2 sm:grid-cols-2"
          value={slot}
          onValueChange={setSlot}
        >
          <Label
            htmlFor="flow-am"
            className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border p-3 text-sm font-medium transition-colors hover:bg-muted/35 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/[0.04]"
          >
            <RadioGroupItem value="AM" id="flow-am" />
            <span>AM (8:00 – 12:00)</span>
          </Label>
          <Label
            htmlFor="flow-pm"
            className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border p-3 text-sm font-medium transition-colors hover:bg-muted/35 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/[0.04]"
          >
            <RadioGroupItem value="PM" id="flow-pm" />
            <span>PM (1:00 – 5:00)</span>
          </Label>
        </RadioGroup>
        <PickupDemandNote busy={busySlots?.includes(slot) ?? false} />

        {date && (
          <p className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2 text-center text-sm text-foreground">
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
            disabled={!date || isPending}
          >
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Confirm appointment
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
