import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/payments/checkout/route";
import {
  checkCheckout,
  launchAttempt,
  reserveAttempt,
} from "@/lib/checkout-attempts";

const findFirst = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => {
  const tx = { payment: { findFirst } };
  return {
    default: {
      ...tx,
      $transaction: (fn: (client: typeof tx) => unknown) => fn(tx),
    },
  };
});
vi.mock("@/lib/auth-guards", () => ({
  requireStudent: async () => ({ user: { id: "student" } }),
  isAuthError: () => false,
}));
vi.mock("@/lib/payments", () => ({ lockPayment: vi.fn() }));
vi.mock("@/lib/checkout-attempts", () => ({
  checkCheckout: vi.fn(),
  launchAttempt: vi.fn(),
  reserveAttempt: vi.fn(),
}));
const origin = "https://app.test";
const payment = { currentAttemptId: "a", channel: "GCASH", status: "Pending" };
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", origin);
  findFirst.mockResolvedValue(payment);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function resumeCheckout(attemptId: string) {
  return POST(new Request(`${origin}/api/payments/checkout`, {
    method: "POST",
    headers: { origin, accept: "application/json" },
    body: new URLSearchParams({
      paymentId: "p", requestId: "r", channel: "GCASH", resumeAttemptId: attemptId,
    }),
  }));
}

it("does not open a replacement when Resume checks an expired session", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(checkCheckout).mockResolvedValue("INACTIVE");
  vi.mocked(reserveAttempt).mockResolvedValue("replacement");
  vi.mocked(launchAttempt).mockImplementation(async (id) =>
    id === "a" ? null : "https://checkout.test/new",
  );
  const response = await resumeCheckout("a");
  expect(response.status).toBe(503);
  expect(reserveAttempt).not.toHaveBeenCalled();
  expect(launchAttempt).not.toHaveBeenCalledWith("replacement");
});
it("rejects an old tab's Resume before contacting the current checkout", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect((await resumeCheckout("previous")).status).toBe(503);
  expect(checkCheckout).not.toHaveBeenCalled();
  expect(reserveAttempt).not.toHaveBeenCalled();
  expect(launchAttempt).not.toHaveBeenCalled();
});
it("resumes only the observed checkout without reserving another attempt", async () => {
  vi.mocked(launchAttempt).mockResolvedValueOnce("https://checkout.test/current");
  const response = await resumeCheckout("a");
  expect(await response.json()).toEqual({ checkoutUrl: "https://checkout.test/current" });
  expect(launchAttempt).toHaveBeenCalledWith("a");
  expect(reserveAttempt).not.toHaveBeenCalled();
});

it.each(["retry", "launch"])(
  "redirects a completed %s to payment status",
  async (phase) => {
    vi.mocked(checkCheckout).mockResolvedValue(
      phase === "retry" ? "COMPLETED" : "ACTIVE",
    );
    vi.mocked(reserveAttempt).mockResolvedValue("a");
    vi.mocked(launchAttempt).mockImplementation(async () => {
      findFirst.mockResolvedValue({ ...payment, status: "Paid" });
      return null;
    });
    const response = await POST(
      new Request(`${origin}/api/payments/checkout`, {
        method: "POST",
        headers: { origin },
        body: new URLSearchParams({
          paymentId: "p",
          requestId: "r",
          channel: "GCASH",
        }),
      }),
    );
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(
      `${origin}/dashboard/payments/success?paymentId=p&attemptId=a`,
    );
    if (phase === "retry") expect(reserveAttempt).not.toHaveBeenCalled();
  },
);
