import { describe, expect, it } from "vitest";
import { canCancelApplication } from "./application-rules";

describe("canCancelApplication", () => {
  const base = {
    requestStatus: "Pending",
    paymentStatus: "Pending",
    appointmentStatus: null,
  };

  it("allows an unpaid application with no appointment", () => {
    expect(canCancelApplication(base)).toBe(true);
  });

  it("allows an application whose appointment was cancelled", () => {
    expect(
      canCancelApplication({ ...base, appointmentStatus: "Cancelled" }),
    ).toBe(true);
  });

  it("rejects a paid application", () => {
    expect(canCancelApplication({ ...base, paymentStatus: "Paid" })).toBe(
      false,
    );
  });

  it("rejects a refunded application", () => {
    expect(canCancelApplication({ ...base, paymentStatus: "Refunded" })).toBe(
      false,
    );
  });

  it.each(["Scheduled", "Completed", "No-show"])(
    "rejects an application with a %s appointment",
    (appointmentStatus) => {
      expect(canCancelApplication({ ...base, appointmentStatus })).toBe(false);
    },
  );

  it.each(["Completed", "Rejected", "Cancelled"])(
    "rejects a %s request",
    (requestStatus) => {
      expect(canCancelApplication({ ...base, requestStatus })).toBe(false);
    },
  );
});
