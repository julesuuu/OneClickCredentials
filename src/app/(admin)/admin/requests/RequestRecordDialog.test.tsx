import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { RequestRecordDialog } from "./RequestRecordDialog";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("./actions", () => ({}));
vi.mock("../payments/actions", () => ({}));
vi.mock("../payments/recovery", () => ({}));
vi.mock("@/components/ui/dialog", () => ({
  Dialog: "div",
  DialogContent: "div",
  DialogHeader: "header",
  DialogFooter: "footer",
  DialogTitle: "h2",
  DialogDescription: "p",
}));

function renderRecord(paymentView: boolean, status: string | null) {
  const client = new QueryClient();
  client.setQueryData(["admin-record", "r1"], {
    id: "r1",
    referenceNumber: "REQ-1",
    createdAt: new Date(),
    user: { email: "student@example.org" },
    status: "Pending",
    items: [],
    totalPrice: 150,
    payment: status && {
      id: "p1",
      status,
      createdAt: new Date(),
      amount: 150,
      method: "GCash",
      uploads: [{ id: "proof", name: "receipt.png", url: "/receipt.png" }],
      events: [],
    },
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <RequestRecordDialog
        id="r1"
        schedule=""
        linkedHref="/linked"
        paymentView={paymentView}
        onClose={vi.fn()}
      />
    </QueryClientProvider>,
  );
}

describe("admin record actions", () => {
  it.each([
    ["Pending", "Mark as Paid"],
    ["Paid", "Mark as Refunded"],
  ])(
    "separates financial and document actions for %s payments",
    (status, action) => {
      const request = renderRecord(false, status);
      expect(request).toContain("View payment");
      expect(request).toContain("receipt.png");
      expect(request).toContain("Process request");
      expect(request).not.toContain(action);

      const payment = renderRecord(true, status);
      expect(payment).toContain("View request");
      expect(payment).toContain("receipt.png");
      expect(payment).toContain(action);
      expect(payment).not.toContain("Process request");
    },
  );

  it("omits the payment link when there is no payment", () => {
    const html = renderRecord(false, null);
    expect(html).toContain("No payment recorded");
    expect(html).not.toContain("View payment");
  });
});
