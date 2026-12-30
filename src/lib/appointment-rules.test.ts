import { describe, expect, it } from "vitest";
import {
  APPOINTMENT_MAX_DAYS,
  canBookAppointment,
  availablePickupSlots,
  earliestBookableDate,
  formatDateKey,
  formatDateOnly,
  isPaymentStepComplete,
  isTerminalRequest,
  isWithinBookingWindow,
  latestBookableDate,
  parseDateOnly,
  todayKeyInManila,
  toLocalCalendarDate,
} from "./appointment-rules";

const today = parseDateOnly("2026-01-15");

describe("parseDateOnly", () => {
  it("returns UTC midnight", () => {
    const date = parseDateOnly("2026-02-01");
    expect(date.getUTCFullYear()).toBe(2026);
    expect(date.getUTCMonth()).toBe(1);
    expect(date.getUTCDate()).toBe(1);
    expect(date.getUTCHours()).toBe(0);
  });

  it.each(["", "2026-2-1", "not-a-date", "2026-02-31"])(
    "rejects %s",
    (value) => {
      expect(() => parseDateOnly(value)).toThrow();
    },
  );
});

describe("Manila calendar helpers", () => {
  it("computes the Manila calendar date across UTC midnight boundaries", () => {
    expect(todayKeyInManila(new Date("2026-12-04T15:59:59Z"))).toBe("2026-12-04");
    expect(todayKeyInManila(new Date("2026-12-04T16:00:00Z"))).toBe("2026-12-05");
    expect(todayKeyInManila(new Date("2026-12-31T16:00:00Z"))).toBe("2027-01-01");
  });

  it("formats UTC-midnight dates consistently", () => {
    const date = parseDateOnly("2026-12-05");
    expect(formatDateKey(date)).toBe("2026-12-05");
    expect(formatDateOnly(date, { month: "short", day: "numeric", year: "numeric" })).toBe(
      "Dec 5, 2026",
    );
    const local = toLocalCalendarDate(date);
    expect(local.getFullYear()).toBe(2026);
    expect(local.getMonth()).toBe(11);
    expect(local.getDate()).toBe(5);
  });
});

describe("booking window", () => {
  it("starts today", () => {
    expect(earliestBookableDate(today).getUTCDate()).toBe(15);
    expect(isWithinBookingWindow(parseDateOnly("2026-01-15"), today)).toBe(true);
    expect(isWithinBookingWindow(parseDateOnly("2026-01-14"), today)).toBe(
      false,
    );
  });

  it("ends exactly 30 days out", () => {
    expect(APPOINTMENT_MAX_DAYS).toBe(30);
    expect(formatDateKey(latestBookableDate(today))).toBe("2026-02-14");
    expect(isWithinBookingWindow(parseDateOnly("2026-02-14"), today)).toBe(true);
    expect(isWithinBookingWindow(parseDateOnly("2026-02-15"), today)).toBe(
      false,
    );
  });

  it.each([
    ["03:59:59", ["AM", "PM"]],
    ["04:00:00", ["PM"]],
    ["08:59:59", ["PM"]],
    ["09:00:00", []],
    ["16:00:00", []],
  ])("offers only unexpired Manila sessions at %s UTC", (time, slots) => {
    const now = new Date(`2026-01-15T${time}Z`);
    expect(availablePickupSlots("2026-01-15", now)).toEqual(slots);
    expect(availablePickupSlots("2026-01-17", now)).toEqual(["AM", "PM"]);
  });
});

describe("isTerminalRequest", () => {
  it.each(["Rejected", "Cancelled", "Completed"])(
    "is terminal for a %s request",
    (requestStatus) => {
      expect(isTerminalRequest({ requestStatus, paymentStatus: "Paid" })).toBe(
        true,
      );
    },
  );

  it.each(["Refunded", "Cancelled"])(
    "is terminal for a %s payment",
    (paymentStatus) => {
      expect(
        isTerminalRequest({ requestStatus: "Pending", paymentStatus }),
      ).toBe(true);
    },
  );

  it("is not terminal for an active request", () => {
    expect(
      isTerminalRequest({ requestStatus: "Pending", paymentStatus: "Paid" }),
    ).toBe(false);
  });
});

describe("isPaymentStepComplete", () => {
  it("is true for a paid payment", () => {
    expect(
      isPaymentStepComplete({ paymentStatus: "Paid", paymentChannel: null }),
    ).toBe(true);
  });

  it("is true for pending cash", () => {
    expect(
      isPaymentStepComplete({
        paymentStatus: "Pending",
        paymentChannel: "CASH",
      }),
    ).toBe(true);
  });

  it.each([
    ["Pending", null],
    ["Pending", "GCASH"],
    ["Failed", "CASH"],
    ["Failed", "GCASH"],
    [null, "CASH"],
  ])("is false for %s / %s", (paymentStatus, paymentChannel) => {
    expect(
      isPaymentStepComplete({
        paymentStatus: paymentStatus as string | null,
        paymentChannel: paymentChannel as string | null,
      }),
    ).toBe(false);
  });
});

describe("canBookAppointment", () => {
  const base = {
    requestStatus: "Pending",
    paymentStatus: "Paid",
    paymentChannel: null,
    existingAppointmentStatus: null,
  };

  it("allows a paid request", () => {
    expect(canBookAppointment(base)).toBe(true);
    expect(
      canBookAppointment({ ...base, existingAppointmentStatus: "No-show" }),
    ).toBe(true);
  });

  it("allows pending cash with no or a cancelled appointment", () => {
    const cash = {
      ...base,
      paymentStatus: "Pending",
      paymentChannel: "CASH",
    };
    expect(canBookAppointment(cash)).toBe(true);
    expect(
      canBookAppointment({ ...cash, existingAppointmentStatus: "Cancelled" }),
    ).toBe(true);
  });

  it.each([
    { paymentStatus: "Pending", paymentChannel: "GCASH" },
    { paymentStatus: "Pending", paymentChannel: null },
    { paymentStatus: "Failed", paymentChannel: "CASH" },
    { paymentStatus: "Refunded", paymentChannel: null },
    { paymentStatus: "Cancelled", paymentChannel: "CASH" },
  ])("blocks %o", (patch) => {
    expect(canBookAppointment({ ...base, ...patch })).toBe(false);
  });

  it.each(["Scheduled", "Completed"])(
    "blocks an existing %s appointment",
    (existingAppointmentStatus) => {
      expect(canBookAppointment({ ...base, existingAppointmentStatus })).toBe(
        false,
      );
    },
  );

  it("blocks a terminal request", () => {
    expect(canBookAppointment({ ...base, requestStatus: "Rejected" })).toBe(
      false,
    );
  });
});
