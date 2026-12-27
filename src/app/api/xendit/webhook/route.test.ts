import { afterEach, expect, it, vi } from "vitest";
import { getSession } from "@/lib/xendit";
import { reconcileSession } from "@/lib/checkout-attempts";
import { POST } from "./route";

vi.mock("@/lib/checkout-attempts", () => ({ reconcileSession: vi.fn() }));
vi.mock("@/lib/xendit", async (original) => ({
  ...(await original<typeof import("@/lib/xendit")>()),
  getSession: vi.fn(),
}));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
function post(token: string) {
  vi.stubEnv("XENDIT_WEBHOOK_TOKEN", "secret");
  return POST(
    new Request("https://app.test", {
      method: "POST",
      headers: { "x-callback-token": token },
      body: JSON.stringify({
        event: "payment_session.completed",
        data: { payment_session_id: "ps" },
      }),
    }),
  );
}
it("invalid token", async () => {
  expect((await post("bad")).status).toBe(401);
  expect(getSession).not.toHaveBeenCalled();
  expect(reconcileSession).not.toHaveBeenCalled();
});
it("returns a retryable failure when reconciliation cannot start a transaction", async () => {
  vi.mocked(getSession).mockResolvedValueOnce({
    payment_session_id: "ps",
    status: "COMPLETED",
    amount: 500,
    currency: "PHP",
    reference_id: "attempt",
    payment_id: "py",
    payment_link_url: null,
  });
  const timeout = Object.assign(new Error("Transaction start timed out"), { code: "P2028" });
  vi.mocked(reconcileSession).mockRejectedValueOnce(timeout);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const response = await post("secret");
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Webhook handler failed" });
    expect(reconcileSession).toHaveBeenCalledOnce();
  } finally {
    log.mockRestore();
  }
});
it("uses the verified session reference for an early callback", async () => {
  const session = {
    payment_session_id: "ps",
    status: "COMPLETED" as const,
    amount: 500,
    currency: "PHP",
    reference_id: "attempt",
    payment_id: "py",
    payment_link_url: null,
  };
  vi.mocked(getSession).mockResolvedValue(session);
  expect((await post("secret")).status).toBe(200);
  expect(reconcileSession).toHaveBeenCalledWith(session);
});
