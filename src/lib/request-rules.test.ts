import { describe, expect, it } from "vitest";
import { canCancelRequest } from "./request-rules";

describe("canCancelRequest", () => {
  const base = {
    requestStatus: "Pending",
    paymentStatus: "Pending",
    appointmentStatus: null,
  };

  it("allows an unpaid request with no appointment", () => {
    expect(canCancelRequest(base)).toBe(true);
  });

  it("allows a request whose appointment was cancelled", () => {
    expect(
      canCancelRequest({ ...base, appointmentStatus: "Cancelled" }),
    ).toBe(true);
  });

  it("rejects a paid request", () => {
    expect(canCancelRequest({ ...base, paymentStatus: "Paid" })).toBe(
      false,
    );
  });

  it("rejects a refunded request", () => {
    expect(canCancelRequest({ ...base, paymentStatus: "Refunded" })).toBe(
      false,
    );
  });

  it.each(["Scheduled", "Completed", "No-show"])(
    "rejects a request with a %s appointment",
    (appointmentStatus) => {
      expect(canCancelRequest({ ...base, appointmentStatus })).toBe(false);
    },
  );

  it.each(["Completed", "Rejected", "Cancelled"])(
    "rejects a %s request",
    (requestStatus) => {
      expect(canCancelRequest({ ...base, requestStatus })).toBe(false);
    },
  );
});
