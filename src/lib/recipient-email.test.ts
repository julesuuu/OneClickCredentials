import { describe, expect, it } from "vitest";
import { resolveRecipientEmail } from "./recipient-email";

describe("resolveRecipientEmail", () => {
  const account = {
    email: " student@example.com ",
    emailVerified: true,
    studentProfile: { contactEmail: "other@example.com" },
  };

  it("uses the verified account even when a different profile address exists", () => {
    expect(resolveRecipientEmail(account)).toBe("student@example.com");
  });

  it("skips unverified accounts without falling back to profile data", () => {
    expect(resolveRecipientEmail({ ...account, emailVerified: false })).toBeNull();
  });

  it("skips blank addresses", () => {
    expect(resolveRecipientEmail({ ...account, email: " " })).toBeNull();
  });
});
