import { describe, expect, it } from "vitest";
import {
  APPOINTMENT_LEAD_DAYS,
  APPOINTMENT_MAX_DAYS,
  canBookAppointment,
  earliestBookableDate,
  isPaymentStepComplete,
  isTerminalRequest,
  isWithinBookingWindow,
  latestBookableDate,
  parseDateOnly,
} from "./appointment-rules";

const today = new Date(2026, 0, 15); // local 15 Jan 2026

describe("parseDateOnly", () => {
  it("returns local midnight", () => {
    const date = parseDateOnly("2026-02-01");
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(1);
    expect(date.getDate()).toBe(1);
    expect(date.getHours()).toBe(0);
  });

  it.each(["", "2026-2-1", "not-a-date", "2026-02-31"])(
    "rejects %s",
    (value) => {
      expect(() => parseDateOnly(value)).toThrow();
    },
  );
});

describe("booking window", () => {
  it("starts exactly 7 days out", () => {
    expect(APPOINTMENT_LEAD_DAYS).toBe(7);
    expect(earliestBookableDate(today).getDate()).toBe(22);
    expect(isWithinBookingWindow(new Date(2026, 0, 22), today)).toBe(true);
    expect(isWithinBookingWindow(new Date(2026, 0, 21), today)).toBe(false);
  });

  it("ends exactly 90 days out", () => {
    expect(APPOINTMENT_MAX_DAYS).toBe(90);
    expect(latestBookableDate(today).getDate()).toBe(15);
    expect(isWithinBookingWindow(new Date(2026, 3, 15), today)).toBe(true);
    expect(isWithinBookingWindow(new Date(2026, 3, 16), today)).toBe(false);
  });
});

describe("isTerminalRequest", () => {
  it.each(["Rejected", "Cancelled", "Completed"])(
    "is terminal for a %s request",
    (requestStatus) => {
      expect(
        isTerminalRequest({ requestStatus, paymentStatus: "Paid" }),
      ).toBe(true);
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

  it.each(["Scheduled", "Completed", "No-show"])(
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
