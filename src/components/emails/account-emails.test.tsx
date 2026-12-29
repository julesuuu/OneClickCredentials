import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";
import ForgotPasswordEmail from "./password-reset";
import DeleteAccountEmail from "./delete-account";

describe("ForgotPasswordEmail", () => {
  it("links only through the reset button and shows the one-hour expiry", async () => {
    const html = await render(
      ForgotPasswordEmail({
        username: "Jules",
        userEmail: "jules@email.com",
        resetUrl: "https://oneclickapp.online/auth/reset?token=abc",
      }),
    );
    expect(html).toContain("Reset your password");
    expect(html).toContain("jules@email.com");
    expect(html).toContain('href="https://oneclickapp.online/auth/reset?token=abc"');
    expect(html.match(/token=abc/g)).toHaveLength(1);
    expect(html).not.toContain("Having trouble?");
    expect(html).toContain("you can safely ignore this email");
    expect(html).toContain("This link expires in 1 hour.");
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
    expect(html).toContain('href="https://oneclickapp.online/auth/delete?token=abc"');
    expect(html.match(/token=abc/g)).toHaveLength(1);
    expect(html).not.toContain("Having trouble?");
    expect(html).toContain("you can safely ignore this email");
    expect(html).toMatch(/<a\b[^>]*background-color:#b91c1c/);
  });
});
