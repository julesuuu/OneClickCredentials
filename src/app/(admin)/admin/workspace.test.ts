import { describe, expect, it } from "vitest";
import { upcomingToday } from "./today-pickups";
import {
  legacyPaymentHref,
  linkedRecordHref,
  paymentViewFor,
} from "./workspace-links";

describe("old payment bookmarks", () => {
  it("opens the pending queue or filters the payment history", () => {
    expect(paymentViewFor(null, "Pending")).toBe("review");
    expect(paymentViewFor(null, "Paid")).toBe("history");
    expect(paymentViewFor("history", "Pending")).toBe("history");
    expect(
      legacyPaymentHref({ view: "review", q: "A B" }),
    ).toBe("/admin/payments?view=review&q=A+B");
    expect(legacyPaymentHref({ view: "all" })).toBeNull();
    expect(
      legacyPaymentHref({ view: "history", request: "123", origin: "view=history" }),
    ).toBeNull();
  });
  it("returns to the original filtered record without nesting links", () => {
    const origin = "q=A+B&request=123&schedule=booking%3D456";
    const href = linkedRecordHref(false, "123", origin);
    const target = new URL(href, "https://example.org");
    expect(target.pathname).toBe("/admin/payments");
    expect(target.searchParams.get("request")).toBe("123");
    expect(linkedRecordHref(true, "123", target.search)).toBe(
      `/admin/requests?${origin}`,
    );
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
