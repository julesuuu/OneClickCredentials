"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PickupDemandNote } from "@/components/appointments/pickup-demand-note";
import {
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { PickupSlotPicker } from "@/components/appointments/pickup-slot-picker";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  formatDateKey,
  formatDateOnly,
  toLocalCalendarDate,
} from "@/lib/appointment-rules";
import { cn } from "@/lib/utils";
import { rescheduleAppointment } from "../appointments/actions";
import { PickupDatesNotice, usePickupDates } from "../pickup-dates";

export function RescheduleDialog({
  appointment,
  documentSummary,
  onConflict,
  onOpenChange,
}: {
  appointment: { id: string; date: Date; timeSlot: string; updatedAt: Date };
  documentSummary: string;
  onConflict: () => void;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [date, setDate] = useState<Date | undefined>(() =>
    toLocalCalendarDate(appointment.date),
  );
  const [preferredSlot, setTimeSlot] = useState(appointment.timeSlot);
  const [submitting, setSubmitting] = useState(false);
  const dates = usePickupDates();
  const openDates = dates.isError ? undefined : dates.data;
  const firstDate = openDates?.keys().next().value;

  const dateKey = date ? format(date, "yyyy-MM-dd") : "";
  const day = openDates?.get(dateKey);
  const timeSlot = day && !day.slots.includes(preferredSlot) ? day.slots[0] : preferredSlot;
  const changed =
    dateKey !== formatDateKey(appointment.date) ||
    timeSlot !== appointment.timeSlot;
  const canSave = !!day && !!timeSlot && changed && !submitting;

  async function handleSave() {
    if (!canSave) return;
    setSubmitting(true);
    try {
      const result = await rescheduleAppointment(
        appointment.id, dateKey, timeSlot, appointment.updatedAt.toISOString(),
      );
      onOpenChange(false);
      if ("error" in result) {
        onConflict();
        return;
      }
      toast.success("Appointment rescheduled successfully");
      router.refresh();
    } catch (err) {
      void dates.refetch();
      toast.error(
        err instanceof Error ? err.message : "Failed to reschedule appointment",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)] overflow-y-auto wrap-anywhere sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Reschedule pickup</DialogTitle>
        <DialogDescription>
          {documentSummary}
          <br />
          Currently{" "}
          {formatDateOnly(appointment.date, {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}{" "}
          · <span className="whitespace-nowrap">{appointment.timeSlot} session</span>
        </DialogDescription>
      </DialogHeader>

      {!openDates || !firstDate ? (
        <PickupDatesNotice query={dates} />
      ) : (
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="reschedule-date">New date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  id="reschedule-date"
                  disabled={submitting}
                  variant="outline"
                  className={cn(
                    "h-auto min-h-11 w-full justify-start whitespace-normal text-left font-normal wrap-anywhere",
                    !date && "text-muted-foreground",
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {date ? format(date, "MMMM d, yyyy") : "Pick a date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent
                aria-label="Choose a new pickup date"
                className="w-auto max-w-[calc(100vw-1rem)] p-0"
                align="center"
              >
                <CalendarComponent
                  className="[--cell-size:min(--spacing(7),calc((100vw-4rem)/7))]"
                  mode="single"
                  defaultMonth={
                    day ? date : toLocalCalendarDate(firstDate)
                  }
                  selected={date}
                  onSelect={setDate}
                  disabled={(d) => !openDates.has(format(d, "yyyy-MM-dd"))}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">New time slot</p>
            <PickupSlotPicker
              value={timeSlot}
              onValueChange={setTimeSlot}
              available={day?.slots}
              disabled={submitting || !day}
            />
            <PickupDemandNote busy={day?.busySlots.includes(timeSlot) ?? false} />
          </div>
        </div>
      )}

      <DialogFooter className="gap-2">
        <Button
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={submitting}
        >
          Cancel
        </Button>
        <Button onClick={handleSave} disabled={!canSave}>
          {submitting ? "Saving…" : "Save changes"}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
