import { beforeEach, expect, it, vi } from "vitest";
import { requireAdmin } from "@/lib/auth-guards";
import { recordPaymentEvent } from "@/lib/payment-events";
import { recoverCheckout } from "./recovery";

const { findUnique, updateMany } = vi.hoisted(() => ({
  findUnique: vi.fn(),
  updateMany: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({
  default: {
    user: { findUniqueOrThrow: vi.fn().mockResolvedValue({ name: "Lead" }) },
    payment: { findUnique },
    $transaction: (run: (tx: unknown) => unknown) =>
      run({ payment: { findUnique }, checkoutAttempt: { updateMany } }),
  },
}));
vi.mock("@/lib/auth-guards", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/lib/payments", () => ({ lockPayment: vi.fn() }));
vi.mock("@/lib/payment-events", () => ({ recordPaymentEvent: vi.fn() }));

const attempt = {
  id: "attempt", state: "UNKNOWN", revision: 1, amount: 100,
  providerSessionId: null, updatedAt: new Date(0),
};
const payment = {
  id: "p", method: "Online", amount: 100, status: "Pending",
  currentAttempt: attempt, documentRequest: { revision: 1, status: "Pending" },
  events: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireAdmin).mockResolvedValue({
    user: { id: "admin", name: "Registrar", role: "admin" },
    session: { impersonatedBy: null },
  } as Awaited<ReturnType<typeof requireAdmin>>);
  findUnique.mockResolvedValue(payment);
  updateMany.mockResolvedValue({ count: 1 });
});

it("requires admin access", async () => {
  vi.mocked(requireAdmin).mockRejectedValueOnce(new Error("Unauthorized"));
  await expect(recoverCheckout("p", "attempt", true)).rejects.toThrow();
  expect(findUnique).not.toHaveBeenCalled();
});

it.each([
  { status: "Paid" }, { providerCheckoutId: "ps-1" }, { events: [{ id: "hold" }] },
  { reviewRequired: true }, { providerPaymentId: "py-1" }, { paidAt: new Date(0) },
  { method: "Cash" }, { currentAttempt: { ...attempt, amount: 99 } },
  { currentAttempt: { ...attempt, revision: 0 } },
  { currentAttempt: { ...attempt, state: "ACTIVE" } },
  { currentAttempt: { ...attempt, id: "new" } },
  { currentAttempt: { ...attempt, updatedAt: new Date() } },
  { currentAttempt: { ...attempt, providerSessionId: "ps-1" } },
])("blocks unsafe release: %j", async (change) => {
  findUnique.mockResolvedValue({ ...payment, ...change });
  expect(await recoverCheckout("p", "attempt", true)).toEqual({
    success: false, error: expect.stringContaining("Review the latest payment history"),
  });
  expect(updateMany).not.toHaveBeenCalled();
});

it.each([59_999, 60_000])("checks the recovery delay at %i ms", async (age) => {
  const now = vi.spyOn(Date, "now").mockReturnValue(age);
  try {
    expect((await recoverCheckout("p", "attempt", true)).success).toBe(age === 60_000);
    expect(updateMany).toHaveBeenCalledTimes(age === 60_000 ? 1 : 0);
  } finally {
    now.mockRestore();
  }
});

it("records who released an unbound checkout and why", async () => {
  expect(await recoverCheckout("p", "attempt", true)).toEqual({ success: true });
  expect(updateMany).toHaveBeenCalledWith({
    where: { id: "attempt", paymentId: "p", state: "UNKNOWN", providerSessionId: null },
    data: { state: "INACTIVE" },
  });
  expect(recordPaymentEvent).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    type: "CHECKOUT_INACTIVE", actor: expect.objectContaining({ userId: "admin" }),
    message: expect.stringContaining("no Xendit checkout or payment for attempt"),
    metadata: { attemptId: "attempt" },
  }));
});

it("requires explicit confirmation", async () => {
  expect(await recoverCheckout("p", "attempt", false)).toEqual({
    success: false, error: expect.stringContaining("Confirm the Xendit check"),
  });
  expect(updateMany).not.toHaveBeenCalled();
});

it("reports a lost update without recording a release", async () => {
  updateMany.mockResolvedValueOnce({ count: 0 });
  expect(await recoverCheckout("p", "attempt", true)).toEqual({
    success: false, error: "Checkout changed. Refresh this payment.",
  });
  expect(recordPaymentEvent).not.toHaveBeenCalled();
});

it("retains both staff identities for impersonated recovery", async () => {
  vi.mocked(requireAdmin).mockResolvedValueOnce({
    user: { id: "registrar", role: "admin" }, session: { impersonatedBy: "lead" },
  } as Awaited<ReturnType<typeof requireAdmin>>);
  await recoverCheckout("p", "attempt", true);
  expect(recordPaymentEvent).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    actor: { type: "Admin", userId: "lead", name: "Lead" },
    metadata: { attemptId: "attempt", effectiveUserId: "registrar" },
  }));
});
