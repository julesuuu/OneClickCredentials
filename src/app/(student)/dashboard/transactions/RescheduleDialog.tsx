"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PickupDemandNote } from "@/components/appointments/pickup-demand-note";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  formatDateOnly,
  toLocalCalendarDate,
} from "@/lib/appointment-rules";
import { cn } from "@/lib/utils";
import { rescheduleAppointment } from "../appointments/actions";
import { getAvailableAppointmentDates } from "../requests/flow-actions";

export function RescheduleDialog({
  appointment,
  documentSummary,
  onOpenChange,
}: {
  appointment: { id: string; date: Date; timeSlot: string };
  documentSummary: string;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [date, setDate] = useState<Date | undefined>(() =>
    toLocalCalendarDate(appointment.date),
  );
  const [timeSlot, setTimeSlot] = useState(appointment.timeSlot);
  const [submitting, setSubmitting] = useState(false);
  const [openDates, setOpenDates] = useState<Map<string, string[]>>(new Map());

  useEffect(() => {
    let cancelled = false;
    getAvailableAppointmentDates()
      .then((rows) => {
        if (!cancelled) setOpenDates(new Map(rows.map((row) => [row.date, row.busySlots])));
      })
      .catch(() => {
        if (!cancelled) toast.error("Could not load pickup dates");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const busySlots = date ? openDates.get(format(date, "yyyy-MM-dd")) : undefined;

  async function handleSave() {
    if (!date || !timeSlot) return;
    setSubmitting(true);
    try {
      await rescheduleAppointment(
        appointment.id,
        format(date, "yyyy-MM-dd"),
        timeSlot,
      );
      toast.success("Appointment rescheduled successfully");
      onOpenChange(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to reschedule appointment",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reschedule Appointment</DialogTitle>
          <DialogDescription>
            {documentSummary}
            &ensp;&middot;&ensp; Currently{" "}
            {formatDateOnly(appointment.date, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}{" "}
            · {appointment.timeSlot} session
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label>New Date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !date && "text-muted-foreground",
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {date ? format(date, "MMMM d, yyyy") : "Pick a date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="center">
                <CalendarComponent
                  mode="single"
                  selected={date}
                  onSelect={setDate}
                  disabled={(d) => !openDates.has(format(d, "yyyy-MM-dd"))}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-2">
            <Label>New Time Slot</Label>
            <RadioGroup value={timeSlot} onValueChange={setTimeSlot}>
              <div className="flex gap-2">
                <Label
                  htmlFor="reschedule-am"
                  className="flex-1 flex items-center gap-3 p-4 border rounded-lg cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/5 hover:bg-muted/50 transition-colors"
                >
                  <RadioGroupItem value="AM" id="reschedule-am" />
                  <div>
                    <div className="font-medium">AM Session</div>
                    <div className="text-sm text-muted-foreground">
                      8:00 AM - 12:00 PM
                    </div>
                  </div>
                </Label>
                <Label
                  htmlFor="reschedule-pm"
                  className="flex-1 flex items-center gap-3 p-4 border rounded-lg cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/5 hover:bg-muted/50 transition-colors"
                >
                  <RadioGroupItem value="PM" id="reschedule-pm" />
                  <div>
                    <div className="font-medium">PM Session</div>
                    <div className="text-sm text-muted-foreground">
                      1:00 PM - 5:00 PM
                    </div>
                  </div>
                </Label>
              </div>
            </RadioGroup>
            <PickupDemandNote busy={busySlots?.includes(timeSlot) ?? false} />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={!busySlots || !timeSlot || submitting}
          >
            {submitting ? "Saving..." : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
