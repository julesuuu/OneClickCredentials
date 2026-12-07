import { describe, expect, it } from "vitest";
import { resolveRecipientEmail } from "./recipient-email";

describe("resolveRecipientEmail", () => {
  it("prefers the contact email when it is set", () => {
    expect(
      resolveRecipientEmail("student@example.com", "account@example.com"),
    ).toBe("student@example.com");
  });

  it("trims the contact email", () => {
    expect(
      resolveRecipientEmail("  student@example.com  ", "account@example.com"),
    ).toBe("student@example.com");
  });

  it("falls back to the account email when the contact email is blank", () => {
    expect(resolveRecipientEmail("   ", "account@example.com")).toBe(
      "account@example.com",
    );
  });

  it("falls back when no contact email exists", () => {
    expect(resolveRecipientEmail(undefined, "account@example.com")).toBe(
      "account@example.com",
    );
    expect(resolveRecipientEmail(null, "account@example.com")).toBe(
      "account@example.com",
    );
  });
});
