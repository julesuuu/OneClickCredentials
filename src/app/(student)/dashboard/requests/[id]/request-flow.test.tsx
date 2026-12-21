import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { RequestFlow } from "./RequestFlow";
import { PickupDatesNotice } from "../../pickup-dates";
import type { RequestFlowData } from "./flow-types";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("../flow-actions", () => ({
  selectCashPayment: vi.fn(),
  getAvailableAppointmentDates: vi.fn(),
}));
vi.mock("../../appointments/actions", () => ({ createAppointment: vi.fn() }));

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
