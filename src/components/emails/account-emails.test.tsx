import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";
import ForgotPasswordEmail from "./password-reset";
import DeleteAccountEmail from "./delete-account";
import ChangeEmailEmail from "./change-email";

describe("ForgotPasswordEmail", () => {
  it("renders the button, the link fallback, and the expiry", async () => {
    const html = await render(
      ForgotPasswordEmail({
        username: "Jules",
        userEmail: "jules@email.com",
        resetUrl: "https://oneclickapp.online/auth/reset?token=abc",
      }),
    );
    expect(html).toContain("Reset your password");
    expect(html).toContain("jules@email.com");
    expect(html).toContain("https://oneclickapp.online/auth/reset?token=abc");
    expect(html).toContain("break-all");
    expect(html).toContain("This link expires in 24 hours for your security.");
    expect(html).toMatch(/<a\b[^>]*background-color:#ca3500/);
  });
});

describe("DeleteAccountEmail", () => {
  it("renders the danger tone, the consequence notice, and the deadline", async () => {
    const html = await render(
      DeleteAccountEmail({
        username: "Jules",
        userEmail: "jules@email.com",
        deleteUrl: "https://oneclickapp.online/auth/delete?token=abc",
      }),
    );
    expect(html).toContain("Delete account");
    expect(html).toContain("undone");
    expect(html).toContain("This link expires in 24 hours for your security.");
    expect(html).toContain("https://oneclickapp.online/auth/delete?token=abc");
    expect(html).toMatch(/<a\b[^>]*background-color:#b91c1c/);
  });
});

describe("ChangeEmailEmail", () => {
  it("renders the confirm button, new email, link fallback, and expiry", async () => {
    const html = await render(
      ChangeEmailEmail({
        username: "Jules",
        newEmail: "new@email.com",
        verifyUrl: "https://oneclickapp.online/api/auth/verify-email?token=abc",
      }),
    );
    expect(html).toContain("Confirm your new email");
    expect(html).toContain("new@email.com");
    expect(html).toContain("https://oneclickapp.online/api/auth/verify-email?token=abc");
    expect(html).toContain("break-all");
    expect(html).toContain("This link expires in 24 hours for your security.");
    expect(html).toMatch(/<a\b[^>]*background-color:#ca3500/);
  });
});
