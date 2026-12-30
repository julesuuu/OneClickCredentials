import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@react-email/render";
import jsQR from "jsqr";
import sharp from "sharp";
import { parseClaimReference } from "./request-reference";

const sendMock = vi.fn();
const batchMock = vi.fn();
const resendConstructorMock = vi.fn();

vi.mock("resend", () => ({
  Resend: class MockResend {
    emails = { send: sendMock };
    batch = { send: batchMock };
    constructor(apiKey: string) {
      resendConstructorMock(apiKey);
    }
  },
}));

import {
  getAppUrl,
  sendDocumentRequestStatusEmail,
  sendEmail,
  sendClosureEmails,
  sendStudentNotificationEmail,
} from "./email";

const originalEnv = { ...process.env };

beforeEach(() => {
  vi.clearAllMocks();
  process.env = {
    ...originalEnv,
    RESEND_API_KEY: "re_test_key_1",
    EMAIL_SENDER_NAME: "OneClickCredentials",
    EMAIL_TRANSACTIONAL_DOMAIN: "",
    EMAIL_SENDER_ADDRESS: "noreply@oneclickapp.online",
    NEXT_PUBLIC_BASE_URL: "https://oneclickapp.online",
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  process.env = { ...originalEnv };
});

it("distinguishes partial closure rejection from an uncertain submission", async () => {
  const input = {
    to: "student@example.org", studentName: "Student", title: "Pickup cancelled",
    subject: "Pickup cancelled", message: "Rebook", actionPath: "/dashboard/transactions",
  };
  batchMock.mockResolvedValueOnce({ data: { data: [{ id: "accepted" }], errors: [{ index: 1 }] } });
  expect(await sendClosureEmails([input, input])).toEqual(["accepted", "failed"]);
  batchMock.mockResolvedValueOnce({ error: { message: "timeout" } });
  expect(await sendClosureEmails([input])).toEqual(["unconfirmed"]);
  process.env.RESEND_API_KEY = "";
  expect(await sendClosureEmails([input])).toEqual(["skipped"]);
});

it("sends separate closure messages in batches of at most 100", async () => {
  batchMock.mockResolvedValue({ data: { errors: [] } });
  const inputs = Array.from({ length: 101 }, (_, i) => ({
    to: `student${i}@example.org`, studentName: "Student", title: "Pickup cancelled",
    subject: "Pickup cancelled", message: "Rebook", reason: "Suspension",
    actionPath: "/dashboard/transactions",
  }));
  inputs[0].to = "student@icloud.com";
  await sendClosureEmails(inputs);
  expect(batchMock).toHaveBeenCalledTimes(2);
  const [messages, options] = batchMock.mock.calls[0];
  expect(options.batchValidation).toBe("permissive");
  expect(messages).toHaveLength(100);
  expect(batchMock.mock.calls[1][0]).toHaveLength(1);
  expect(messages[0].to).toBe(inputs[0].to);
  expect(await render(messages[0].react)).not.toContain("/dashboard/transactions");
  expect(await render(messages[1].react)).toContain("/dashboard/transactions");
});

describe("getAppUrl", () => {
  it("builds URLs from NEXT_PUBLIC_BASE_URL without duplicate slashes", () => {
    process.env.NEXT_PUBLIC_BASE_URL = "https://oneclickapp.online/";
    expect(getAppUrl("/dashboard/requests")).toBe(
      "https://oneclickapp.online/dashboard/requests",
    );
    expect(getAppUrl("dashboard/requests")).toBe(
      "https://oneclickapp.online/dashboard/requests",
    );
  });

  it("falls back to localhost when base URL env vars are unset", () => {
    delete process.env.NEXT_PUBLIC_BASE_URL;
    delete process.env.BETTER_AUTH_URL;
    expect(getAppUrl("/dashboard")).toBe("http://localhost:3000/dashboard");
  });
});

describe("sendEmail", () => {
  it("routes notification replies to support when using a sending subdomain", async () => {
    process.env.EMAIL_TRANSACTIONAL_DOMAIN = "notify.oneclickapp.online";
    process.env.EMAIL_SENDER_ADDRESS = "support@oneclickapp.online";
    sendMock.mockResolvedValue({ data: { id: "email_test" }, error: null });
    await sendEmail({ to: "student@example.com", subject: "Test", react: {} as never });
    expect(sendMock.mock.calls[0][0]).toMatchObject({
      from: "OneClickCredentials <updates@notify.oneclickapp.online>",
      replyTo: "support@oneclickapp.online",
    });
  });

  it("skips sending when RESEND_API_KEY is missing", async () => {
    delete process.env.RESEND_API_KEY;
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = await sendEmail({
      to: "student@example.com",
      subject: "Test",
      react: {} as never,
    });

    expect(result).toEqual({
      sent: false,
      failure: "skipped",
      reason: "Email service is not configured",
    });
    expect(sendMock).not.toHaveBeenCalled();
    expect(warnSpy.mock.calls).toEqual([
      ["[email] Notification skipped: missing configuration."],
    ]);
    warnSpy.mockRestore();
  });

  it("skips sending when recipient is empty", async () => {
    const result = await sendEmail({
      to: "   ",
      subject: "Test",
      react: {} as never,
    });

    expect(result).toEqual({
      sent: false,
      failure: "skipped",
      reason: "Missing recipient email",
    });
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("returns sent=false without throwing when Resend returns an error", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    sendMock.mockResolvedValue({
      data: null,
      error: {
        statusCode: 422,
        message: "Rejected student@example.com?token=private",
        name: "validation_error",
      },
    });

    const result = await sendEmail({
      to: "student@example.com",
      subject: "Test",
      react: {} as never,
    });

    expect(result).toEqual({
      sent: false,
      failure: "failed",
      reason: "Provider rejected notification",
    });
    expect(errorSpy.mock.calls).toEqual([["[email] Notification rejected by provider."]]);
    errorSpy.mockRestore();
  });

  it.each([null, 503])("keeps provider failures private (status %s)", async (statusCode) => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    sendMock.mockResolvedValue({
      data: null,
      error: { name: "application_error", statusCode, message: "No response: token=private" },
    });
    const result = await sendEmail({
      to: "student@example.com",
      subject: "Test",
      react: {} as never,
    });
    expect(errorSpy.mock.calls).toEqual([
      ["[email] Notification unconfirmed: provider unavailable."],
    ]);
    expect(result).toEqual({
      sent: false, failure: "unconfirmed", reason: "Provider unavailable",
    });
  });

  it("returns sent=false without throwing when Resend rejects", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    sendMock.mockRejectedValue(new Error("Network timeout for student@example.com?token=private"));

    const result = await sendEmail({
      to: "student@example.com",
      subject: "Your Transcript of Records is ready",
      react: {} as never,
    });

    expect(result).toEqual({
      sent: false,
      failure: "unconfirmed",
      reason: "Submission exception",
    });
    expect(errorSpy.mock.calls).toEqual([
      ["[email] Notification unconfirmed: submission exception."],
    ]);
    errorSpy.mockRestore();
  });
});

describe("sendDocumentRequestStatusEmail", () => {
  it.each([
    {
      status: "Processing",
      expectedSubject: "Your Transcript of Records request is being processed",
      expectedUrl: "https://oneclickapp.online/dashboard/transactions",
      expectedText: "Request being processed",
    },
    {
      status: "Ready",
      expectedSubject: "Your Transcript of Records is ready for pickup",
      expectedUrl:
        "https://oneclickapp.online/dashboard/requests/req_1?step=appointment",
      expectedText: "Book pickup appointment",
    },
    {
      status: "Completed",
      expectedSubject: "Your Transcript of Records request has been completed",
      expectedUrl: "https://oneclickapp.online/dashboard/transactions",
      expectedText: "Request completed",
    },
    {
      status: "Rejected",
      expectedSubject: "Your Transcript of Records request was rejected",
      expectedUrl: "https://oneclickapp.online/dashboard/transactions",
      expectedText: "Missing clearance",
    },
  ])(
    "sends $status notification email with rendered HTML",
    async ({ status, expectedSubject, expectedUrl, expectedText }) => {
      sendMock.mockResolvedValue({ data: { id: "email_123" }, error: null });

      const result = await sendDocumentRequestStatusEmail({
        to: "student@example.com",
        studentName: "Juan Dela Cruz",
        requestId: "req_1",
        documentNames: ["Transcript of Records"],
        referenceNumber: "OCC-2026-0042",
        status,
        declineReason: status === "Rejected" ? "Missing clearance" : undefined,
      });

      expect(result).toEqual({ sent: true, id: "email_123" });
      expect(sendMock).toHaveBeenCalledTimes(1);

      const payload = sendMock.mock.calls[0][0];
      expect(payload.from).toBe(
        "OneClickCredentials <noreply@oneclickapp.online>",
      );
      expect(payload.to).toBe("student@example.com");
      expect(payload.subject).toBe(expectedSubject);

      const html = await render(payload.react);
      expect(payload.attachments).toBeUndefined();
      expect(html).not.toContain(">Status</p>");
      expect(html).toContain(`>${status}</p>`);
      expect(html).toContain("Juan Dela Cruz");
      expect(html).toContain("Transcript of Records");
      expect(html).toContain("OCC-2026-0042");
      expect(html).toContain(expectedUrl);
      expect(html).toContain(expectedText);
    },
  );

  it("renders every document and a count-aware subject", async () => {
    sendMock.mockResolvedValue({ data: { id: "email_multi" }, error: null });

    await sendDocumentRequestStatusEmail({
      to: "student@example.com",
      studentName: "Juan Dela Cruz",
      requestId: "req_2",
      documentNames: ["Transcript of Records", "Good Moral Certificate"],
      referenceNumber: "OCC-2026-0043",
      status: "Ready",
    });

    const payload = sendMock.mock.calls[0][0];
    expect(payload.subject).toBe("Your 2 documents are ready for pickup");
    const html = await render(payload.react);
    expect(html).toContain("Transcript of Records");
    expect(html).toContain("Good Moral Certificate");
    expect(html).toContain("OCC-2026-0043");
  });

  it.each(["student@example.com", "student@icloud.com"])("embeds a scannable claim pass for %s", async (to) => {
    sendMock.mockResolvedValue({ data: { id: "email_ready" }, error: null });

    await sendDocumentRequestStatusEmail({
      to,
      studentName: "Juan Dela Cruz",
      requestId: "req_1",
      documentNames: ["Transcript of Records"],
      referenceNumber: "OCC-2026-0042",
      status: "Ready",
      appointment: { date: "2026-12-12", timeSlot: "AM" },
    });

    const payload = sendMock.mock.calls[0][0];
    const html = await render(payload.react);
    expect(html).toContain("Saturday, December 12, 2026");
    expect(html).toContain("AM Session (8:00 - 12:00)");
    expect(html).not.toMatch(/href=|Sign in|View pickup details|View claim stub/);
    expect(html).toContain("OCC-2026-0042");
    expect(payload.attachments).toHaveLength(1);
    const [file] = payload.attachments;
    expect(file.contentType).toBe("image/png");
    expect(html).toContain(`src="cid:${file.contentId}"`);
    const png = sharp(file.content);
    expect((await png.metadata()).format).toBe("png");
    const { data, info } = await png.resize(180).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const code = jsQR(new Uint8ClampedArray(data), info.width, info.height, {
      inversionAttempts: "dontInvert",
    });
    expect(parseClaimReference(code?.data)).toBe("OCC-2026-0042");
    const text = await render(payload.react, { plainText: true });
    expect(text).toContain("OCC-2026-0042");
    expect(text).toContain("valid ID");
  });

  it("keeps a reference-only pickup notice if no scannable QR can be made", async () => {
    sendMock.mockResolvedValue({ data: { id: "email_legacy" }, error: null });
    await sendDocumentRequestStatusEmail({
      to: "student@example.com", studentName: "Juan", requestId: "r",
      documentNames: ["Transcript"], referenceNumber: "legacy-reference",
      status: "Ready", appointment: { date: "2026-12-12", timeSlot: "AM" },
    });
    const payload = sendMock.mock.calls[0][0];
    expect(payload.attachments).toBeUndefined();
    const html = await render(payload.react);
    expect(html).not.toContain("cid:");
    expect(html).toContain("legacy-reference");
    expect(html).toContain("valid ID");
  });

  it("falls back to the booking link when no appointment exists", async () => {
    sendMock.mockResolvedValue({ data: { id: "email_book" }, error: null });

    await sendDocumentRequestStatusEmail({
      to: "student@example.com",
      studentName: "Juan Dela Cruz",
      requestId: "req_1",
      documentNames: ["Transcript of Records"],
      referenceNumber: "OCC-2026-0042",
      status: "Ready",
      appointment: null,
    });

    const html = await render(sendMock.mock.calls[0][0].react);
    expect(html).toContain("step=appointment");
  });

  it.each([
    ["Evening", "Evening"],
    [" ", "Session to be confirmed"],
  ])("labels a nonstandard session (%j)", async (timeSlot, expectedLabel) => {
    sendMock.mockResolvedValue({ data: { id: "email_slot" }, error: null });

    await sendDocumentRequestStatusEmail({
      to: "student@example.com",
      studentName: "Juan Dela Cruz",
      requestId: "req_1",
      documentNames: ["Transcript of Records"],
      referenceNumber: "OCC-2026-0042",
      status: "Ready",
      appointment: { date: "2026-12-12", timeSlot },
    });

    const html = await render(sendMock.mock.calls[0][0].react);
    expect(html).toContain(expectedLabel);
    expect(html).not.toContain("PM Session (1:00 - 5:00)");
  });
});

describe("Apple mailbox notifications", () => {
  it.each(["iCloud.com ", "me.com", "mac.com"])(
    "replaces dashboard links with directions for %s",
    async (domain) => {
      sendMock.mockResolvedValue({ data: { id: "email_test" }, error: null });
      const recipient = { to: `student@${domain}`, studentName: "Maria" };
      await sendStudentNotificationEmail({
        ...recipient,
        subject: "Request received",
        title: "Request received",
        message: "Reference: TEST-001",
        actionPath: "/dashboard/requests/123",
      });
      await sendDocumentRequestStatusEmail({
        ...recipient,
        requestId: "123",
        referenceNumber: "TEST-001",
        documentNames: ["Transcript"],
        status: "Ready",
      });

      expect(sendMock).toHaveBeenCalledTimes(2);
      for (const [{ react }] of sendMock.mock.calls) {
        const html = await render(react);
        const text = await render(react, { plainText: true });
        for (const body of [html, text]) {
          expect(body).toContain("TEST-001");
          expect(body).toContain("Transactions");
          expect(body).toContain("Sign in to OneClickCredentials");
          expect(body).not.toMatch(/href=|oneclickapp\.online|\/dashboard/i);
        }
      }
    },
  );
});

describe("sendStudentNotificationEmail", () => {
  it("renders title, details, and CTA link", async () => {
    sendMock.mockResolvedValue({ data: { id: "email_456" }, error: null });

    const result = await sendStudentNotificationEmail({
      to: "student@example.com",
      studentName: "Maria Santos",
      subject: "Verification Approved",
      title: "Verification Approved",
      message: "Your profile has been verified.",
      tone: "success",
      badgeText: "Verified",
      details: [{ label: "Student No.", value: "2024-0001" }],
      actionLabel: "Start a Request",
      actionPath: "/dashboard/requests/new",
    });

    expect(result).toEqual({ sent: true, id: "email_456" });
    const payload = sendMock.mock.calls[0][0];
    const html = await render(payload.react);
    expect(html).toContain("Maria Santos");
    expect(html).toContain("Verification Approved");
    expect(html).toContain("2024-0001");
    expect(html).toContain("https://oneclickapp.online/dashboard/requests/new");
  });
});
