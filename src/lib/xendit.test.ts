import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CHANNEL_MAX_AMOUNT,
  cancelSession,
  createSession,
  getSession,
  isXenditChannel,
  verifyCallbackToken,
} from "./xendit";

const fetchMock = vi.fn();

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

const sessionRow = {
  payment_session_id: "ps_1",
  status: "ACTIVE",
  payment_link_url: "https://checkout.xendit.co/sessions/ps_1",
  amount: 500,
  currency: "PHP",
  reference_id: "pay_1",
  payment_id: null,
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("XENDIT_SECRET_KEY", "xnd_development_test");
  vi.stubEnv("XENDIT_WEBHOOK_TOKEN", "callback-token");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("createSession", () => {
  it("uses configured credentials without assuming a key prefix", async () => {
    vi.stubEnv("XENDIT_SECRET_KEY", "opaque-mock-key");
    fetchMock.mockResolvedValue(jsonResponse(sessionRow));
    await getSession("ps_1");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe(
      `Basic ${Buffer.from("opaque-mock-key:").toString("base64")}`,
    );
  });
  it("creates a single-channel PAY session in pesos", async () => {
    fetchMock.mockResolvedValue(jsonResponse(sessionRow));

    const result = await createSession({
      attemptId: "attempt_1",
      paymentId: "pay_1",
      amount: 500,
      channel: "GCASH",
      description: "Transcript x1",
      successUrl: "https://app.test/success",
      cancelUrl: "https://app.test/cancel",
    });

    expect(result.payment_session_id).toBe("ps_1");

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.xendit.co/sessions");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe(
      `Basic ${Buffer.from("xnd_development_test:").toString("base64")}`,
    );

    const body = JSON.parse(init.body);
    expect(body).toMatchObject({
      reference_id: "attempt_1",
      session_type: "PAY",
      mode: "PAYMENT_LINK",
      amount: 500,
      currency: "PHP",
      country: "PH",
      allowed_payment_channels: ["GCASH"],
      description: "Transcript x1",
      success_return_url: "https://app.test/success",
      cancel_return_url: "https://app.test/cancel",
      metadata: { paymentId: "pay_1" },
    });
    expect(body.expires_at).toBeTypeOf("string");
    expect(body).not.toHaveProperty("customer");
  });

  it("surfaces the Xendit error message", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { error_code: "INVALID_API_KEY", message: "API key is not authorized" },
        401,
      ),
    );

    await expect(
      createSession({
        attemptId: "attempt_1",
        paymentId: "pay_1",
        amount: 500,
        channel: "GCASH",
        description: "Transcript x1",
        successUrl: "https://app.test/success",
        cancelUrl: "https://app.test/cancel",
      }),
    ).rejects.toThrow("API key is not authorized");
  });
});

describe("cancelSession", () => {
  it("treats a non-active session as already cancelled", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          error_code: "INVALID_SESSION_STATUS",
          message: "Session status is COMPLETED",
        },
        422,
      ),
    );

    await expect(cancelSession("ps_1")).resolves.toBeUndefined();
  });

  it("rethrows other cancel errors", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { error_code: "NOT_FOUND", message: "Session not found" },
        404,
      ),
    );

    await expect(cancelSession("ps_1")).rejects.toThrow("Session not found");
  });
});

describe("verifyCallbackToken", () => {
  it("accepts the configured token", () => {
    expect(verifyCallbackToken("callback-token")).toBe(true);
  });

  it.each([null, "", "wrong", "callback-token-longer"])(
    "rejects %s",
    (header) => {
      expect(verifyCallbackToken(header)).toBe(false);
    },
  );

  it("rejects everything when the token is not configured", () => {
    vi.stubEnv("XENDIT_WEBHOOK_TOKEN", "");
    expect(verifyCallbackToken("callback-token")).toBe(false);
  });
});

describe("isXenditChannel", () => {
  it("accepts the online channels only", () => {
    expect(isXenditChannel("GCASH")).toBe(true);
    expect(isXenditChannel("PAYMAYA")).toBe(true);
    expect(isXenditChannel("QRPH")).toBe(true);
    expect(isXenditChannel("CASH")).toBe(false);
    expect(isXenditChannel("card")).toBe(false);
  });

  it("exposes per-channel limits", () => {
    expect(CHANNEL_MAX_AMOUNT.QRPH).toBe(50_000);
    expect(CHANNEL_MAX_AMOUNT.GCASH).toBe(100_000);
  });
});
