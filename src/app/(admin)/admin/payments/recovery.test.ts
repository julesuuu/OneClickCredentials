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
    user: { id: "admin", name: "Registrar" },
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
  { currentAttempt: { ...attempt, state: "ACTIVE" } },
  { currentAttempt: { ...attempt, id: "new" } },
  { currentAttempt: { ...attempt, updatedAt: new Date() } },
  { currentAttempt: { ...attempt, providerSessionId: "ps-1" } },
])("blocks unsafe release: %j", async (change) => {
  findUnique.mockResolvedValue({ ...payment, ...change });
  await expect(recoverCheckout("p", "attempt", true)).rejects.toThrow();
  expect(updateMany).not.toHaveBeenCalled();
});

it("records who released an unbound checkout and why", async () => {
  await recoverCheckout("p", "attempt", true);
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
  await expect(recoverCheckout("p", "attempt", false)).rejects.toThrow();
  expect(updateMany).not.toHaveBeenCalled();
});
