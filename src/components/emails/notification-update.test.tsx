import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";
import NotificationUpdateEmail from "./notification-update";

const base = {
  studentName: "Maria Santos",
  title: "Verification approved",
  message: "Your profile has been verified.",
  actionUrl: "https://oneclickapp.online/dashboard/applications/new",
};

describe("NotificationUpdateEmail", () => {
  it("renders the success bar, pill, details, and CTA", async () => {
    const html = await render(
      NotificationUpdateEmail({
        ...base,
        tone: "success",
        badgeText: "Verified",
        details: [{ label: "Student no.", value: "2024-0001" }],
        actionLabel: "Start an application",
      }),
    );
    expect(html).toContain("border-top:3px solid #15803d");
    expect(html).toContain("Verified");
    expect(html).toContain("2024-0001");
    expect(html).toContain("Start an application");
  });

  it("renders a reason notice for danger tone", async () => {
    const html = await render(
      NotificationUpdateEmail({
        ...base,
        title: "Payment failed",
        tone: "danger",
        reason: "Card declined",
      }),
    );
    expect(html).toContain("border-top:3px solid #b91c1c");
    expect(html).toContain("Card declined");
  });

  it("defaults the CTA label and tone", async () => {
    const html = await render(NotificationUpdateEmail(base));
    expect(html).toContain("Open Dashboard");
    expect(html).toContain("border-top:3px solid #ca3500");
  });
});
