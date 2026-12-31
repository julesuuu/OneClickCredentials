import { afterEach, expect, it, vi } from "vitest";
import { getSession, XenditError } from "@/lib/xendit";
import { reconcileSession } from "@/lib/checkout-attempts";
import { POST } from "./route";

vi.mock("@/lib/checkout-attempts", () => ({ reconcileSession: vi.fn() }));
vi.mock("@/lib/xendit", async (original) => ({
  ...(await original<typeof import("@/lib/xendit")>()),
  getSession: vi.fn(),
}));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});
function post(token: string, event = "payment_session.completed") {
  vi.stubEnv("XENDIT_WEBHOOK_TOKEN", "secret");
  return POST(
    new Request("https://app.test", {
      method: "POST",
      headers: { "x-callback-token": token },
      body: JSON.stringify({
        event,
        data: { payment_session_id: "ps" },
      }),
    }),
  );
}
const verified = {
  payment_session_id: "ps",
  status: "COMPLETED" as const,
  amount: 500,
  currency: "PHP",
  reference_id: "attempt",
  payment_id: "py",
  payment_link_url: null,
};

it("does not treat a single payment failure as a terminal session result", async () => {
  expect((await post("secret", "payment.failure")).status).toBe(200);
  expect(reconcileSession).not.toHaveBeenCalled();
});
it("requests redelivery when the lookup returns a different session", async () => {
  vi.mocked(getSession).mockResolvedValueOnce({ ...verified, payment_session_id: "other" });
  expect((await post("secret")).status).toBe(503);
  expect(reconcileSession).not.toHaveBeenCalled();
});
it.each(["expired", "canceled"])("handles a delayed %s event using the latest result", async (event) => {
  vi.mocked(getSession).mockResolvedValueOnce(verified);
  expect((await post("secret", `payment_session.${event}`)).status).toBe(200);
  expect(reconcileSession).toHaveBeenCalledWith(verified);
});
it("allows redelivery after a provider outage without logging the response", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(getSession).mockRejectedValueOnce(
    new XenditError("student@example.test signed URL", "SERVER_ERROR", 502),
  );
  const response = await post("secret");
  expect(response.status).toBe(500);
  expect(await response.json()).toEqual({ error: "Webhook handler failed" });
  expect(reconcileSession).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalledWith("Xendit webhook handler error", "Xendit HTTP 502");
});
it("invalid token", async () => {
  expect((await post("bad")).status).toBe(401);
  expect(getSession).not.toHaveBeenCalled();
  expect(reconcileSession).not.toHaveBeenCalled();
});
it("returns a retryable failure when reconciliation cannot start a transaction", async () => {
  vi.mocked(getSession).mockResolvedValueOnce(verified);
  const timeout = Object.assign(new Error("Transaction start timed out"), { code: "P2028" });
  vi.mocked(reconcileSession).mockRejectedValueOnce(timeout);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const response = await post("secret");
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Webhook handler failed" });
    expect(reconcileSession).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledWith("Xendit webhook handler error", "P2028");
  } finally {
    log.mockRestore();
  }
});
it("uses the verified session reference for an early callback", async () => {
  vi.mocked(getSession).mockResolvedValue(verified);
  expect((await post("secret")).status).toBe(200);
  expect(reconcileSession).toHaveBeenCalledWith(verified);
});
