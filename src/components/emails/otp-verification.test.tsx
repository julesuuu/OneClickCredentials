import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";
import OTPVerificationEmail from "./otp-verification";

const cases = [
  { type: "sign-in", heading: "Your Sign-In Code", label: "Sign-in code" },
  {
    type: "email-verification",
    heading: "Verify Your Email Address",
    label: "Verification code",
  },
  { type: "forget-password", heading: "Password Reset Code", label: "Reset code" },
  {
    type: "two-factor",
    heading: "Two-Factor Authentication Code",
    label: "Authentication code",
  },
  {
    type: "change-email",
    heading: "Email Change Verification Code",
    label: "Confirmation code",
  },
] as const;

describe("OTPVerificationEmail", () => {
  it.each(cases)(
    "renders $type with its own label",
    async ({ type, heading, label }) => {
      const html = await render(
        OTPVerificationEmail({ username: "Jules", otp: "482913", type }),
      );
      expect(html).toContain(heading);
      expect(html).toContain(label);
      expect(html).toContain("482913");
      expect(html).toContain("Expires in 5 minutes.");
    },
  );

  it("keeps the type-specific ignore sentence", async () => {
    const html = await render(
      OTPVerificationEmail({
        username: "Jules",
        otp: "482913",
        type: "forget-password",
      }),
    );
    expect(html).toContain("request a password reset");
    expect(html).toContain("you can safely ignore this email.");
  });

  it("does not render the old clock emoji", async () => {
    const html = await render(
      OTPVerificationEmail({ username: "Jules", otp: "482913", type: "sign-in" }),
    );
    expect(html).not.toContain("⏱");
  });

  it("renders a sensible fallback for an unknown type", async () => {
    const html = await render(
      OTPVerificationEmail({
        username: "Jules",
        otp: "482913",
        type: "magic-link" as never,
      }),
    );
    expect(html).toContain("Verification Code");
    expect(html).toContain("Verification code");
    expect(html).not.toContain("undefined");
  });
});
