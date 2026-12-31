import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { startOnlinePayment } from "@/app/(student)/dashboard/payments/actions";
import { POST } from "./route";

vi.mock("@/app/(student)/dashboard/payments/actions", () => ({
  startOnlinePayment: vi.fn(),
}));
vi.mock("@/lib/auth-guards", () => ({ isAuthError: () => false }));

const origin = "https://app.test";
function submit(channel: string, source = origin, accept = "text/html") {
  return POST(new Request(`${origin}/api/payments/checkout`, {
    method: "POST",
    headers: { origin: source, accept },
    body: new URLSearchParams({ channel, requestId: "req", paymentId: "pay" }),
  }));
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", origin);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it.each(["GCASH", "PAYMAYA", "QRPH"])("hands %s off with a GET", async (channel) => {
  const checkoutUrl = "https://checkout.xendit.co/sessions/ps_1?token=abc";
  vi.mocked(startOnlinePayment).mockResolvedValueOnce({ checkoutUrl });
  const response = await submit(channel);
  expect(startOnlinePayment).toHaveBeenCalledWith("pay", channel, "req", 0, undefined);
  expect(response.status).toBe(303);
  expect(response.headers.get("location")).toBe(checkoutUrl);
});

it("returns the Xendit short link without redirecting a fetch across origins", async () => {
  const checkoutUrl = "https://dev.xen.to/example";
  vi.mocked(startOnlinePayment).mockResolvedValueOnce({ checkoutUrl });
  const response = await submit("GCASH", origin, "application/json");
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ checkoutUrl });
  expect(response.headers.get("cache-control")).toBe("no-store");
});

it("returns a recoverable failure when a resume request fails", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(startOnlinePayment).mockRejectedValueOnce(new Error("student@example.test"));
  const response = await submit("GCASH", origin, "application/json");
  expect(response.status).toBe(503);
  expect(await response.text()).toBe("");
  expect(log).toHaveBeenCalledWith("Could not open Xendit checkout", "Unclassified");
});

it.each(["", "x".repeat(129)])("rejects an invalid resume ID instead of creating a session", async (id) => {
  const response = await POST(new Request(`${origin}/api/payments/checkout`, {
    method: "POST",
    headers: { origin },
    body: new URLSearchParams({
      channel: "GCASH", requestId: "req", paymentId: "pay", resumeAttemptId: id,
    }),
  }));
  expect(response.status).toBe(400);
  expect(startOnlinePayment).not.toHaveBeenCalled();
});

it("rejects foreign submissions and unsupported channels before checkout", async () => {
  expect((await submit("GCASH", "https://other.test")).status).toBe(403);
  expect((await submit("CASH")).status).toBe(400);
  expect(startOnlinePayment).not.toHaveBeenCalled();
});

it("returns to the payment step if Xendit is unavailable", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(startOnlinePayment).mockRejectedValueOnce(new Error("unavailable"));
  const response = await submit("PAYMAYA");
  expect(response.status).toBe(303);
  expect(response.headers.get("location")).toBe(
    `${origin}/dashboard/requests/req?step=payment&checkout=failed`,
  );
});
