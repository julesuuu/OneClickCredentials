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
afterEach(() => vi.unstubAllEnvs());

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
