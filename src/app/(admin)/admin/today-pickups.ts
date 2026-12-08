import {
  CLINIC_TIME_ZONE,
  formatDateKey,
  todayKeyInManila,
} from "@/lib/appointment-rules";

export function upcomingToday<
  T extends { date: Date; status: string; timeSlot: string },
>(bookings: T[], now: Date) {
  const today = todayKeyInManila(now);
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: CLINIC_TIME_ZONE,
    }).format(now),
  );
  return bookings
    .filter(
      (b) =>
        b.status === "Scheduled" &&
        formatDateKey(b.date) === today &&
        (b.timeSlot === "AM" ? hour < 12 : b.timeSlot === "PM" && hour < 17),
    )
    .sort((a, b) => a.timeSlot.localeCompare(b.timeSlot));
}
