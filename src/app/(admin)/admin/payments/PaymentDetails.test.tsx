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
