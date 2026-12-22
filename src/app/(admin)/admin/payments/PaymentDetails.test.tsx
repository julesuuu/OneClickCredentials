import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PaymentDetails } from "./PaymentDetails";

const payment = {
  id: "p1",
  status: "Pending",
  method: "GCash",
  paymentMethodType: null,
  amount: 150,
  referenceNumber: "PAY-1",
  createdAt: "2026-12-01T00:00:00.000Z",
  paidAt: null,
  failureReason: null,
  uploads: [],
  events: [],
} as unknown as ComponentProps<typeof PaymentDetails>["payment"];

describe("PaymentDetails read-only mode", () => {
  it("offers retry only for unbound unknown attempts in the admin payment view", () => {
    const render = (providerSessionId: string | null, onAllowRetry?: () => void) =>
      renderToStaticMarkup(
        <PaymentDetails
          payment={{
            ...payment, method: "Online", currentAttemptId: "attempt-1",
            currentAttempt: { state: "UNKNOWN", providerSessionId },
          }}
          onMarkPaid={vi.fn()}
          onAllowRetry={onAllowRetry}
        />,
      );
    const html = render(null, vi.fn());
    expect(html).toContain("attempt-1");
    expect(html).toContain("Allow payment retry");
    expect(html).toContain('name="confirmed"');
    expect(html).not.toContain('name="reason"');
    expect(html).not.toContain("Mark as Paid");
    expect(render(null)).not.toContain("Allow payment retry");
    expect(render("ps-123", vi.fn())).not.toContain("Allow payment retry");
  });
  it("omits action buttons when no handlers are provided", () => {
    const html = renderToStaticMarkup(<PaymentDetails payment={payment} />);
    expect(html).toContain("Payment details");
    expect(html).not.toContain("Mark as Paid");
    expect(html).not.toContain("Mark as Refunded");
  });

  it("renders uploaded receipts", () => {
    const html = renderToStaticMarkup(
      <PaymentDetails
        payment={
          {
            ...payment,
            uploads: [{ id: "proof", name: "receipt.png", url: "/receipt.png" }],
          } as unknown as ComponentProps<typeof PaymentDetails>["payment"]
        }
      />,
    );
    expect(html).toContain("Receipts");
    expect(html).toContain("receipt.png");
  });

  it("renders action buttons when handlers are provided", () => {
    const html = renderToStaticMarkup(
      <PaymentDetails
        payment={payment}
        onMarkPaid={vi.fn()}
        onRefund={vi.fn()}
        isPending={false}
      />,
    );
    expect(html).toContain("Mark as Paid");
  });
});
