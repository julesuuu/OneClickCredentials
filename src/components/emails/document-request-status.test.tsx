import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";
import DocumentRequestStatusEmail from "./document-request-status";

const base = {
  studentName: "Juan Dela Cruz",
  documentNames: ["Transcript of Records"],
  referenceNumber: "OCC-2026-0042",
  actionUrl: "https://oneclickapp.online/dashboard/transactions",
};

describe("DocumentRequestStatusEmail", () => {
  it("turns Ready with a booking into a claim pass", async () => {
    const html = await render(
      DocumentRequestStatusEmail({
        ...base,
        status: "Ready",
        appointment: {
          dateLabel: "Saturday, December 12, 2026",
          sessionLabel: "AM Session (8:00 - 12:00)",
        },
      }),
    );
    expect(html).toContain("Ready for pickup");
    expect(html).toContain(">Date</p>");
    expect(html).toContain(">Session</p>");
    expect(html).not.toContain("Please schedule an appointment");
    expect(html).not.toContain("Book pickup appointment");
    expect(html).toContain("Saturday, December 12, 2026");
    expect(html).toContain("AM Session (8:00 - 12:00)");
    expect(html).toContain("valid ID");
    expect(html).toContain("30 days");
    expect(html).not.toContain("View pickup details");
    expect(html).not.toContain("View claim stub");
  });

  it("falls back to the booking prompt when Ready has no appointment", async () => {
    const html = await render(
      DocumentRequestStatusEmail({
        ...base,
        status: "Ready",
        actionUrl:
          "https://oneclickapp.online/dashboard/requests/req_1?step=appointment",
        appointment: null,
      }),
    );
    expect(html).toContain("Book pickup appointment");
    expect(html).toContain("step=appointment");
    expect(html).toContain("Bring a valid ID. Please aim to collect within 30 days of this email.");
    expect(html).not.toContain("cid:");
    expect(html).not.toContain("View claim stub");
    expect(html).not.toContain("Show this email at the registrar counter.");
  });

  it("shows the decline reason for a rejected request", async () => {
    const html = await render(
      DocumentRequestStatusEmail({
        ...base,
        status: "Rejected",
        declineReason: "Missing clearance",
      }),
    );
    expect(html).toContain("Request rejected");
    expect(html).toContain("Missing clearance");
    expect(html).toContain("border-top:3px solid #b91c1c");
  });

  it("renders every document and survives a missing reason", async () => {
    const html = await render(
      DocumentRequestStatusEmail({
        ...base,
        documentNames: ["Transcript of Records", "Good Moral Certificate"],
        status: "Rejected",
        declineReason: null,
      }),
    );
    expect(html).toContain("Transcript of Records");
    expect(html).toContain("Good Moral Certificate");
  });
});
