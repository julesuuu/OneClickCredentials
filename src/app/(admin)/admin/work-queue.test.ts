import { describe, expect, it } from "vitest";
import { checkoutState } from "@/lib/request-rules";
import { paymentContext, pickupWindow, workPreview } from "./work-queue";
import { pickupFilters, workQueueGroups } from "./work-queue-filters";
import { appointmentQueueHref, dashboardRequestHref, scheduleHref } from "./workspace-links";

const payment = {
  amount: 150,
  status: "Pending",
  method: "Online",
  channel: "GCASH",
  checkout: "NONE" as const,
  hasAttempt: false,
};

describe("work queue payment context", () => {
  it("distinguishes cash due and routine online payment from checkout verification", () => {
    expect(paymentContext({ ...payment, method: "Cash", channel: "CASH" }))
      .toBe("₱150 due at pickup");
    expect(paymentContext(payment)).toBe("Awaiting online payment");
    expect(paymentContext({ ...payment, checkout: "ACTIVE", hasAttempt: true }))
      .toBe("Awaiting online payment");
    expect(paymentContext({ ...payment, checkout: "UNKNOWN", hasAttempt: true }))
      .toBe("Checkout needs verification");
    expect(paymentContext({ ...payment, status: "Failed", checkout: "UNKNOWN", hasAttempt: true }))
      .toBe("Checkout needs verification");
    expect(paymentContext({ ...payment, status: "Failed" })).toBe("Payment failed");
  });

  it("reports missing or legacy payment context and preserves terminal payment states", () => {
    const checkout = checkoutState({
      currentAttempt: null,
      currentAttemptId: null,
      providerCheckoutId: "legacy",
    });
    expect(paymentContext(null)).toBe("Payment record needs review");
    expect(paymentContext({ ...payment, checkout })).toBe("Payment record needs review");
    expect(paymentContext({ ...payment, channel: null, method: "Cash" }))
      .toBe("Payment record needs review");
    for (const status of ["Paid", "Refunded", "Cancelled"]) {
      expect(paymentContext({ ...payment, status, checkout })).toBe(status);
    }
  });
});

describe("work queue selection", () => {
  const now = new Date("2026-12-25T04:00:00Z");

  it("subtracts earlier qualifying groups from every later group", () => {
    const groups = workQueueGroups(now);
    expect(groups.map(({ kind }) => kind)).toEqual([
      "not-ready", "pickup-review", "checkout-review", "new", "processing", "processing",
    ]);
    for (const [index, group] of groups.entries()) {
      expect(group.where.AND.slice(1)).toEqual(
        groups.slice(0, index).map(({ where }) => ({ NOT: where.AND[0] })),
      );
    }
    expect(groups.find(({ kind }) => kind === "new")?.byPickup).toBe(false);
  });

  it("keeps full counts while capping the priority-ordered preview", () => {
    expect(workPreview([])).toEqual({ total: 0, urgent: 0, rows: [] });
    const preview = workPreview([
      { kind: "not-ready", count: 2, rows: ["am", "pm"] },
      { kind: "pickup-review", count: 1, rows: ["elapsed"] },
      { kind: "checkout-review", count: 1, rows: ["verify"] },
      { kind: "new", count: 24, rows: ["oldest", "newer"] },
      { kind: "processing", count: 7, rows: ["later"] },
    ]);
    expect(preview.total).toBe(35);
    expect(preview.urgent).toBe(3);
    expect(preview.rows.map(({ request }) => request)).toEqual([
      "am", "pm", "elapsed", "verify", "oldest",
    ]);
  });

  it("keeps elapsed AM pickups in review at Manila noon while PM remains open", () => {
    expect(pickupWindow("AM", now)).toBe("Slot elapsed");
    expect(pickupWindow("PM", now)).toBe("Current window");
    expect(pickupWindow("PM", new Date("2026-12-25T09:00:00Z"))).toBe("Slot elapsed");
    const { today, exceptions, notReadyToday } = pickupFilters(now);
    expect(today).toEqual({ date: new Date("2026-12-25T00:00:00Z"), status: "Scheduled" });
    expect(notReadyToday.timeSlot.in).toEqual(["AM", "PM"]);
    expect(exceptions.OR).toContainEqual({ date: today.date, timeSlot: { in: ["AM"] } });
    expect(pickupFilters(new Date("2026-12-25T16:00:00Z")).today.date)
      .toEqual(new Date("2026-12-26T00:00:00Z"));
  });

  it("links by request or booking ID and carries validated pickup scope", () => {
    expect(dashboardRequestHref("req &1")).toBe("/admin/requests?request=req+%261");
    expect(dashboardRequestHref("req &1", true))
      .toBe("/admin/payments?request=req+%261&view=exceptions");
    const queue = appointmentQueueHref({ date: "2026-12-25", review: true, slot: "AM" });
    expect(queue).toBe("/admin/appointments?status=Scheduled&date=2026-12-25&review=1&slot=AM");
    expect(scheduleHref("booking-7", queue.split("?")[1]))
      .toBe("/admin/appointments?booking=booking-7&date=2026-12-25&status=Scheduled&review=1&slot=AM");
  });
});
