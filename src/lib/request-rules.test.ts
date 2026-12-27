import { describe, expect, it } from "vitest";
import {
  canCancelRequest,
  canCancelRequestWithCheckout,
  canEditDocuments,
  isActiveRequestStatus,
  type CheckoutState,
} from "./request-rules";

describe("canEditDocuments", () => {
  const legacyPending = {
    requestStatus: "Pending",
    paymentStatus: "Pending",
    appointmentStatus: null,
    method: "Cash",
    cashConfirmed: false,
    checkout: "NONE",
  } as const;

  it("legacy cash default, switched cash and checkout eligibility", () => {
    const afterCashSwitch = {
      ...legacyPending,
      method: "Online",
      cashConfirmed: true,
      checkout: "INACTIVE",
    } as const;
    expect(canEditDocuments(legacyPending)).toBe(true);
    expect(canEditDocuments(afterCashSwitch)).toBe(false);
    expect(canEditDocuments({ ...legacyPending, cashConfirmed: true })).toBe(false);
  });

  it.each<[CheckoutState, boolean]>([
    ["NONE", true],
    ["STARTING", false],
    ["ACTIVE", false],
    ["UNKNOWN", false],
    ["INACTIVE", true],
    ["COMPLETED", false],
  ])("checkout %s permits edits: %s", (checkout, allowed) => {
    expect(canEditDocuments({ ...legacyPending, checkout })).toBe(allowed);
  });

  it.each(["Processing", "Ready", "Completed", "Rejected", "Cancelled", "Other"])(
    "blocks %s requests",
    (requestStatus) => {
      expect(canEditDocuments({ ...legacyPending, requestStatus })).toBe(false);
    },
  );

  it.each(["Paid", "Refunded", "Other", null, undefined])(
    "blocks payment status %s",
    (paymentStatus) => {
      expect(canEditDocuments({ ...legacyPending, paymentStatus })).toBe(false);
    },
  );

  it.each(["Scheduled", "Completed", "No-show", "Other"])(
    "blocks %s pickup",
    (appointmentStatus) => {
      expect(canEditDocuments({ ...legacyPending, appointmentStatus })).toBe(false);
    },
  );

  it.each([null, undefined, "Cancelled"])(
    "allows a failed payment with %s pickup",
    (appointmentStatus) => {
      expect(
        canEditDocuments({
          ...legacyPending,
          paymentStatus: "Failed",
          appointmentStatus,
          checkout: "INACTIVE",
        }),
      ).toBe(true);
    },
  );
});

describe("isActiveRequestStatus", () => {
  it.each(["Pending", "Processing", "Ready", "FutureStatus"])(
    "keeps %s as active",
    (status) => {
      expect(isActiveRequestStatus(status)).toBe(true);
    },
  );

  it.each(["Completed", "Rejected", "Cancelled"])(
    "releases documents for %s",
    (status) => {
      expect(isActiveRequestStatus(status)).toBe(false);
    },
  );
});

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

  it.each(["Processing", "Ready", "Completed", "Rejected", "Cancelled", "FutureStatus"])(
    "rejects a %s request",
    (requestStatus) => {
      expect(canCancelRequest({ ...base, requestStatus })).toBe(false);
    },
  );
});

describe("canCancelRequestWithCheckout", () => {
  const base = {
    requestStatus: "Pending",
    paymentStatus: "Pending",
    appointmentStatus: null,
  };

  it.each(["NONE", "INACTIVE"] as const)("allows cancellation with checkout %s", (checkout) => {
    expect(canCancelRequestWithCheckout({ ...base, checkout })).toBe(true);
    for (const requestStatus of ["Processing", "Ready"]) {
      expect(canCancelRequestWithCheckout({ ...base, requestStatus, checkout })).toBe(false);
    }
  });

  it.each(["ACTIVE", "STARTING", "UNKNOWN", "COMPLETED"] as const)(
    "blocks cancellation while checkout is %s even when unpaid",
    (checkout) => {
      expect(canCancelRequestWithCheckout({ ...base, checkout })).toBe(false);
    },
  );

  it("still blocks a paid request with an inactive checkout", () => {
    expect(
      canCancelRequestWithCheckout({
        ...base,
        paymentStatus: "Paid",
        checkout: "INACTIVE",
      }),
    ).toBe(false);
  });
});
