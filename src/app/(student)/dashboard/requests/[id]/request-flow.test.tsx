import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { RequestFlow, flowStepFromPath } from "./RequestFlow";
import {
  endCheckoutMessage,
  endCheckoutNotice,
  inactiveCheckoutMessage,
} from "./PaymentStep";
import { PickupDatesNotice } from "../../pickup-dates";
import type { RequestFlowData } from "./flow-types";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("./edit-options", () => ({ getEditOptions: vi.fn() }));
vi.mock("../flow-actions", () => ({
  selectCashPayment: vi.fn(),
  endCheckout: vi.fn(),
  getAvailableAppointmentDates: vi.fn(),
}));
vi.mock("../actions", () => ({
  confirmRequest: vi.fn(),
  lookupConfirmation: vi.fn(),
  cancelRequest: vi.fn(),
}));
vi.mock("@/lib/auth-client", () => ({
  authClient: { useSession: () => ({ data: { user: { id: "student" } } }) },
}));
vi.mock("../../appointments/actions", () => ({
  createAppointment: vi.fn(),
  cancelAppointment: vi.fn(),
}));

const flow: RequestFlowData = {
  request: {
    id: "req",
    referenceNumber: "OCC-001",
    documents: [],
    documentSummary: "Diploma",
    totalPrice: 300,
    status: "Processing",
    createdAt: "2026-12-01",
    declineReason: null,
  },
  steps: { details: true, payment: false, appointment: false },
  appointment: null,
  payment: null,
  isTerminal: false,
  nextStep: "payment",
  revision: 1,
  canEdit: false,
  canCancel: false,
  checkout: "NONE",
  studentId: "student",
};

it("distinguishes a failed date lookup from an empty schedule", () => {
  const query = { isPending: false, isError: true, refetch: vi.fn() };
  const error = renderToStaticMarkup(<PickupDatesNotice query={query} />);
  expect(error).toContain('role="alert"');
  expect(error).toContain("Try again");
  expect(error).not.toContain("No pickup dates");
  const empty = renderToStaticMarkup(
    <PickupDatesNotice query={{ ...query, isError: false }} />,
  );
  expect(empty).toContain("No pickup dates");
  expect(empty).toContain("Check again");
});

it("shows completion without the destructive badge or actionable payment controls", () => {
  const completed = {
    ...flow,
    isTerminal: true,
    request: { ...flow.request, status: "Completed" },
  };
  const html = renderToStaticMarkup(
    <RequestFlow flow={completed} initialStep="details" />,
  );
  expect(html).toContain("Completed");
  expect(html).toContain("No further steps are available.");
  expect(html).not.toContain('data-variant="destructive"');
  expect(html).not.toContain("Continue to payment");
});

it("shows the registrar status separately from the student's next step", () => {
  const html = renderToStaticMarkup(
    <RequestFlow flow={flow} initialStep="details" />,
  );
  expect(html).toContain("Processing");
});

it("shows the reason for a rejected request and a way back", () => {
  const rejected = {
    ...flow,
    isTerminal: true,
    request: {
      ...flow.request,
      status: "Rejected",
      declineReason: "Missing clearance",
    },
  };
  const html = renderToStaticMarkup(
    <RequestFlow flow={rejected} initialStep="details" />,
  );
  expect(html).toContain("Missing clearance");
  expect(html).toContain('href="/dashboard/transactions"');
  expect(html).not.toContain("Continue to payment");
});

it("offers recovery instead of a blank payment step when no payment exists", () => {
  const html = renderToStaticMarkup(
    <RequestFlow flow={flow} initialStep="payment" />,
  );
  expect(html).toContain("Payment details are unavailable");
  expect(html).toContain("Refresh status");
});

it("offers a labelled payment choice for pending payments", () => {
  const pending = {
    ...flow,
    payment: {
      currentAttemptId: null,
      id: "pay",
      amount: 300,
      status: "Pending",
      channel: null,
      method: "Online",
      failureReason: null,
      paidAt: null,
    },
  };
  const html = renderToStaticMarkup(
    <RequestFlow flow={pending} initialStep="payment" />,
  );
  expect(html).toContain('aria-label="Payment methods"');
  expect(html).toContain("Cash at pickup");
  expect(html).toContain("GCash");
  expect(html).toContain('action="/api/payments/checkout"');
  expect(html).toContain('method="post"');
  expect(html).toContain('name="paymentId" value="pay"');
  expect(html).toContain('name="requestId" value="req"');
  const retry = renderToStaticMarkup(
    <RequestFlow flow={pending} initialStep="payment" checkoutFailed />,
  );
  expect(retry).toContain("Refresh your payment status before trying again");
});

const pendingPayment = {
  id: "pay",
  currentAttemptId: "shown-attempt",
  amount: 300,
  status: "Pending",
  channel: "GCASH",
  method: "Online",
  failureReason: null,
  paidAt: null,
};

it("keeps a stale appointment step on payment after returning unpaid", () => {
  const html = renderToStaticMarkup(
    <RequestFlow
      flow={{ ...flow, checkout: "ACTIVE", payment: pendingPayment }}
      initialStep="appointment"
    />,
  );
  expect(html).toContain("Step 2 of 3: Payment");
  expect(html).toContain("Resume checkout");
});

it("active checkout offers resume or end", () => {
  const active = {
    ...flow,
    checkout: "ACTIVE" as const,
    payment: pendingPayment,
  };
  const html = renderToStaticMarkup(
    <RequestFlow flow={active} initialStep="payment" />,
  );
  expect(html).toContain("Resume checkout");
  expect(html).toContain("End checkout");
  expect(html).toContain('action="/api/payments/checkout"');
  expect(html).toContain('name="channel" value="GCASH"');
  expect(html).toContain('name="resumeAttemptId" value="shown-attempt"');
  expect(html).toContain('name="revision" value="1"');
  expect(html).not.toContain('aria-label="Payment methods"');
  expect(html).not.toContain("Cash at pickup");
});

it("unknown without a session directs students to staff without a dead refresh button", () => {
  const unknown = {
    ...flow,
    checkout: "UNKNOWN" as const,
    payment: pendingPayment,
  };
  const html = renderToStaticMarkup(
    <RequestFlow flow={unknown} initialStep="payment" />,
  );
  expect(html).toContain("registrar");
  expect(html).not.toContain("Refresh status");
  expect(renderToStaticMarkup(
    <RequestFlow flow={{ ...unknown, canVerifyCheckout: true }} initialStep="payment" />,
  )).toContain("Refresh status");
  expect(html).not.toContain("Resume checkout");
  expect(html).not.toContain("End checkout");
  expect(html).not.toContain('aria-label="Payment methods"');
  expect(html).not.toContain("Edit documents");
});

it("offers only a status check while an online payment awaits confirmation", () => {
  const verifying = {
    ...flow,
    checkout: "COMPLETED" as const,
    payment: pendingPayment,
  };
  const html = renderToStaticMarkup(
    <RequestFlow flow={verifying} initialStep="payment" />,
  );
  expect(html).toContain("Do not pay again");
  expect(html).toContain("Refresh status");
  expect(html).not.toContain("/api/payments/checkout");
  expect(html).not.toContain("Cash at pickup");
  expect(html).not.toContain("Continue to appointment");
});

it("expired checkout unlocks edits", () => {
  const expired = {
    ...flow,
    checkout: "INACTIVE" as const,
    canEdit: true,
    canCancel: true,
    payment: pendingPayment,
  };
  const details = renderToStaticMarkup(
    <RequestFlow flow={expired} initialStep="details" />,
  );
  expect(details).toContain("Edit documents");
  expect(details).toContain("Cancel request");
  const payment = renderToStaticMarkup(
    <RequestFlow flow={expired} initialStep="payment" />,
  );
  expect(payment).toContain("no longer active");
  expect(payment).toContain("contact the registrar before paying again");
  expect(payment).toContain('aria-label="Payment methods"');
  expect(payment).toContain('name="revision" value="1"');
  expect(payment).not.toContain("Resume checkout");
  expect(payment).not.toContain('name="resumeAttemptId"');
  expect(payment).not.toContain("End checkout");
});

it("legacy cancellation is exposed with the appointment restriction", () => {
  const legacy = {
    ...flow,
    request: { ...flow.request, status: "Pending" },
    revision: 0,
    canCancel: true,
    checkout: "NONE" as const,
    payment: pendingPayment,
  };
  const html = renderToStaticMarkup(
    <RequestFlow flow={legacy} initialStep="details" />,
  );
  expect(html).toContain("Cancel request");
  const booked = {
    ...legacy,
    canCancel: false,
    appointment: { id: "a1", date: "2026-12-10", timeSlot: "AM", status: "Scheduled" },
  };
  const blocked = renderToStaticMarkup(
    <RequestFlow flow={booked} initialStep="details" />,
  );
  expect(blocked).not.toContain("Cancel request");
  expect(blocked).toContain("cannot be cancelled while");
  for (const status of ["Processing", "Ready"]) {
    const started = { ...booked, request: { ...booked.request, status } };
    const details = renderToStaticMarkup(<RequestFlow flow={started} initialStep="details" />);
    expect(details).toContain("Contact the registrar");
    expect(details).not.toContain("Cancel the pickup appointment");
  }
});

it("parses the destination step from edit-confirmation saved paths", () => {
  // Cash reconfirmation lands on the appointment step; a failed online
  // launch lands on payment carrying the checkout=failed flag.
  expect(flowStepFromPath("/dashboard/requests/req?step=appointment")).toBe(
    "appointment",
  );
  expect(
    flowStepFromPath("/dashboard/requests/req?step=payment&checkout=failed"),
  ).toBe("payment");
  expect(flowStepFromPath("/dashboard/requests/req?step=details")).toBe(
    "details",
  );
  expect(flowStepFromPath("https://checkout.test/pay")).toBeNull();
  expect(flowStepFromPath("/dashboard/requests/req")).toBeNull();
});

it("cash reconfirmation landing renders the appointment step", () => {
  const cash = {
    ...flow,
    checkout: "NONE" as const,
    steps: { details: true, payment: true, appointment: false },
    nextStep: "appointment" as const,
    payment: { ...pendingPayment, channel: "CASH", status: "Pending" },
  };
  const html = renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <RequestFlow flow={cash} initialStep="appointment" />
    </QueryClientProvider>,
  );
  expect(html).toContain('aria-label="Pickup appointment"');
  expect(html).toContain("Step 3 of 3");
  expect(html).toContain("Loading pickup dates");
  expect(html).not.toContain("Request details");
});

it("failed-launch landing renders the payment step with its alert", () => {
  const html = renderToStaticMarkup(
    <RequestFlow
      flow={{ ...flow, checkout: "NONE", payment: pendingPayment }}
      initialStep="payment"
      checkoutFailed
    />,
  );
  expect(html).toContain('aria-label="Payment methods"');
  expect(html).toContain("Refresh your payment status before trying again");
});

it("end checkout surfaces the reconciled state unless it ended", () => {
  expect(endCheckoutNotice("INACTIVE")).toBeNull();
  expect(endCheckoutNotice("NONE")).toBeNull();
  expect(endCheckoutNotice("ACTIVE")).toMatch(/still active/);
  expect(endCheckoutNotice("STARTING")).toMatch(/still active/);
  expect(endCheckoutNotice("UNKNOWN")).toMatch(/refresh the status/i);
  expect(endCheckoutNotice("COMPLETED")).toMatch(/being verified/);
});

it("recovery copy only promises edit and cancel when they are available", () => {
  expect(inactiveCheckoutMessage({ canEdit: true, canCancel: true })).toContain(
    "edit your documents",
  );
  expect(inactiveCheckoutMessage({ canEdit: true, canCancel: true })).toContain(
    "cancel the request",
  );
  const cashLocked = inactiveCheckoutMessage({
    canEdit: false,
    canCancel: true,
  });
  expect(cashLocked).not.toContain("edit your documents");
  expect(cashLocked).toContain("cancel the request");
  const locked = inactiveCheckoutMessage({ canEdit: false, canCancel: false });
  expect(locked).not.toContain("edit your documents");
  expect(locked).not.toContain("cancel the request");
  expect(locked).toContain("new payment method");
  const endLocked = endCheckoutMessage({ canEdit: false, canCancel: false });
  expect(endLocked).toContain("pay another way");
  expect(endLocked).not.toContain("edit your documents");
  expect(endLocked).not.toContain("cancel the request");
  expect(
    endCheckoutMessage({ canEdit: true, canCancel: false }),
  ).toContain("edit your documents");
});

it("inactive checkout with the cash lock does not promise document edits", () => {
  const locked = {
    ...flow,
    checkout: "INACTIVE" as const,
    canEdit: false,
    canCancel: true,
    payment: pendingPayment,
  };
  const html = renderToStaticMarkup(
    <RequestFlow flow={locked} initialStep="payment" />,
  );
  expect(html).toContain("no longer active");
  expect(html).not.toContain("edit your documents");
  expect(html).toContain("cancel the request");
});

it("paid proceeds to booking", () => {
  const paid = {
    ...flow,
    checkout: "COMPLETED" as const,
    steps: { details: true, payment: true, appointment: false },
    nextStep: "appointment" as const,
    payment: { ...pendingPayment, status: "Paid", paidAt: "2026-12-02" },
  };
  const html = renderToStaticMarkup(
    <RequestFlow flow={paid} initialStep="payment" />,
  );
  expect(html).toContain("Payment confirmed");
  expect(html).toContain("Continue to appointment");
});
