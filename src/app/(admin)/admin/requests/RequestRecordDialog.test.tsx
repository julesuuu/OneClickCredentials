import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { RequestRecordDialog, showRecordUpdate } from "./RequestRecordDialog";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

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
    ["accepted", "success", "Record updated. Email accepted for delivery."],
    ["skipped", "warning", "Record updated. Email was skipped. Check the recipient and email settings."],
    ["failed", "warning", "Record updated. The email provider rejected the message."],
    ["unconfirmed", "warning", "Record updated. Check email delivery before resending."],
    ["unchanged", "info", "Status unchanged. No email sent."],
  ] as const)("reports %s email outcomes", (emailOutcome, level, message) => {
    vi.clearAllMocks();
    showRecordUpdate({ success: true, emailOutcome });
    expect(toast[level]).toHaveBeenCalledWith(message);
    if (level !== "success") expect(toast.success).not.toHaveBeenCalled();
  });

  it("keeps payment and checkout feedback independent of email", () => {
    vi.clearAllMocks();
    showRecordUpdate({ success: true });
    showRecordUpdate(undefined);
    expect(toast.success).toHaveBeenCalledTimes(2);
    expect(toast.success).toHaveBeenCalledWith("Record updated.");
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it.each([
    ["Pending", "Mark as Paid"],
    ["Paid", "Mark as Refunded"],
  ])(
    "separates financial and document actions for %s payments",
    (status, action) => {
      const request = renderRecord(false, status);
      expect(request).toContain("View payment");
      expect(request).not.toMatch(/receipt/i);
      expect(request).toContain("Process request");
      expect(request).not.toContain(action);

      const payment = renderRecord(true, status);
      expect(payment).toContain("View request");
      expect(payment).not.toMatch(/receipt/i);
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
