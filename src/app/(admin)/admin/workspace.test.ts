import { describe, expect, it } from "vitest";
import { upcomingToday } from "./today-pickups";
import { legacyPaymentHref } from "./workspace-links";

describe("old payment bookmarks", () => {
  it("opens the pending queue or filters the payment history", () => {
    expect(legacyPaymentHref("Pending")).toBe("/admin/requests?view=review");
    expect(legacyPaymentHref("Paid")).toBe(
      "/admin/requests?view=history&status=Paid",
    );
    expect(legacyPaymentHref()).toBe("/admin/requests?view=history");
  });
});

describe("Manila pickup preview", () => {
  const day = new Date("2026-12-08T00:00:00Z");
  const pm = { date: day, status: "Scheduled", timeSlot: "PM" };
  const am = { ...pm, timeSlot: "AM" };
  const bookings = [pm, { ...am, status: "Cancelled" }, am];
  it.each([
    ["2026-12-07T15:59Z", []],
    ["2026-12-07T16:00Z", [am, pm]],
    ["2026-12-08T04:00Z", [pm]],
    ["2026-12-08T09:00Z", []],
  ])("shows remaining sessions at %s", (instant, expected) => {
    expect(upcomingToday(bookings, new Date(instant as string))).toEqual(
      expected,
    );
  });
});
