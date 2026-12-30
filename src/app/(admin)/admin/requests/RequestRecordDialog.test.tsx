import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { RequestRecordDialog, showRecordUpdate } from "./RequestRecordDialog";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), warning: vi.fn(), info: vi.fn(), error: vi.fn() },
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

function renderRecord(paymentView: boolean, status: string | null, appointment: object | null = null) {
  const client = new QueryClient();
  client.setQueryData(["admin-record", "r1"], {
    id: "r1",
    referenceNumber: "REQ-1",
    createdAt: new Date(),
    user: { email: "student@example.org" },
    status: "Pending",
    appointment,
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
  it("reports blocked actions without announcing a successful update", () => {
    vi.clearAllMocks();
    showRecordUpdate({ success: false, error: "Checkout changed. Refresh this payment." });
    expect(toast.error).toHaveBeenCalledWith("Checkout changed. Refresh this payment.");
    expect(toast.success).not.toHaveBeenCalled();
  });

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

describe("registrar pickup history", () => {
  const booking = {
    id: "pickup", date: new Date("2027-03-22"), timeSlot: "PM", status: "Scheduled",
    cancellationHistorySince: null, cancellations: [],
  };

  it("keeps the active pickup first and displays the original session and Manila cancellation time", () => {
    const html = renderRecord(false, "Paid", {
      ...booking,
      cancellations: [
        {
          id: 2, date: new Date("2027-03-19"), timeSlot: "PM", source: "STUDENT",
          cancelledAt: new Date("2027-03-18T01:30:00Z"),
          actorName: "Jo Cruz", actorRole: "user", reason: null,
        },
        {
          id: 1, date: new Date("2027-03-18"), timeSlot: "AM", source: "DATE_CLOSURE",
          cancelledAt: new Date("2027-03-16T18:00:00Z"),
          actorName: "Alex Santos", actorRole: "admin", reason: "Office closed",
        },
      ],
    });
    expect(html).toContain("Mar 22, 2027 · PM · Scheduled");
    expect(html).toContain("Cancellation history (2)");
    expect(html.indexOf("Mar 22, 2027")).toBeLessThan(html.indexOf("Mar 19, 2027 · PM"));
    expect(html.indexOf("Mar 19, 2027 · PM")).toBeLessThan(html.indexOf("Mar 18, 2027 · AM"));
    expect(html).toContain("Mar 17, 2027, 2:00 AM");
    expect(html).toContain("Jo Cruz (Student)");
    expect(html).toContain("Alex Santos (Registrar)");
    expect(html).toContain("Pickup date closed");
    expect(html).toContain("Office closed");
    expect(html).toContain("No reason provided.");
  });

  it("distinguishes a new booking from an incomplete legacy history", () => {
    const html = renderRecord(false, null, booking);
    expect(html).toContain("No cancellations recorded.");
    expect(html).not.toContain("Tracking began");
    const legacy = renderRecord(false, null, {
      ...booking, status: "Cancelled", cancellationHistorySince: new Date("2027-03-01T02:00:00Z"),
    });
    expect(legacy).toContain("Tracking began");
    expect(legacy).toContain("Mar 1, 2027, 10:00 AM");
    expect(legacy).not.toContain("No cancellations recorded.");
    expect(legacy).not.toContain("No reason provided.");
    expect(renderRecord(false, null)).toContain("No pickup booked.");
    expect(renderRecord(true, "Paid", booking)).not.toContain("Cancellation history");
  });
});
