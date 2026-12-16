import {
  CLINIC_TIME_ZONE,
  formatDateKey,
  todayKeyInManila,
} from "@/lib/appointment-rules";

export function upcomingTimeSlots(now: Date): string[] {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: CLINIC_TIME_ZONE,
    }).format(now),
  );
  const slots: string[] = [];
  if (hour < 12) slots.push("AM");
  if (hour < 17) slots.push("PM");
  return slots;
}

export function upcomingToday<
  T extends { date: Date; status: string; timeSlot: string },
>(bookings: T[], now: Date) {
  const today = todayKeyInManila(now);
  const slots = upcomingTimeSlots(now);
  return bookings
    .filter(
      (b) =>
        b.status === "Scheduled" &&
        formatDateKey(b.date) === today &&
        slots.includes(b.timeSlot),
    )
    .sort((a, b) => a.timeSlot.localeCompare(b.timeSlot));
}
