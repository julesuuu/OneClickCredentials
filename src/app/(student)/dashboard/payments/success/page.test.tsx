import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { reconcileReturn } from "@/lib/checkout-attempts";
import PaymentSuccessPage from "./page";

const findUnique = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ default: { payment: { findUnique } } }));
vi.mock("@/lib/checkout-attempts", () => ({ reconcileReturn: vi.fn() }));
vi.mock("../../student-render", () => ({
  requireStudentForRender: async () => ({ user: { id: "student" } }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({}),
  redirect: (path: string) => { throw new Error(path); },
}));

const payment = {
  id: "p",
  amount: 150,
  currentAttemptId: "a",
  status: "Pending",
  documentRequest: {
    id: "r", userId: "student", referenceNumber: "OCC-1",
    items: [{ documentType: { name: "Diploma" } }],
  },
};
async function renderReturn() {
  const searchParams = Promise.resolve({ paymentId: "p", attemptId: "a" });
  return renderToStaticMarkup(await PaymentSuccessPage({ searchParams }));
}
beforeEach(() => {
  vi.resetAllMocks();
  findUnique.mockResolvedValue(payment);
  vi.mocked(reconcileReturn).mockResolvedValue("pending");
});
afterEach(() => vi.restoreAllMocks());

it("checks ownership before looking up a checkout", async () => {
  findUnique.mockResolvedValue({ ...payment, documentRequest: { userId: "other" } });
  await expect(renderReturn()).rejects.toThrow("/dashboard/transactions");
  expect(reconcileReturn).not.toHaveBeenCalled();
});
it("keeps an interrupted return pending and offers a status check", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(reconcileReturn).mockRejectedValueOnce(new Error("student@example.test"));
  const html = await renderReturn();
  expect(html).toContain("Do not pay again");
  expect(html).toContain("Check payment status");
  expect(html).not.toContain("Continue to appointment");
  expect(html).not.toContain("student@example.test");
  expect(log).toHaveBeenCalledWith("Failed to confirm Xendit session", "Unclassified");
});
it("stops waiting when Xendit has verified that this checkout ended", async () => {
  vi.mocked(reconcileReturn).mockResolvedValueOnce("inactive");
  const html = await renderReturn();
  expect(html).toContain("Checkout ended");
  expect(html).toContain("contact the registrar before paying again");
  expect(html).not.toContain("Check payment status");
  expect(html).not.toContain("Continue to appointment");
});
it("does not describe a replacement checkout as ended on a stale return", async () => {
  vi.mocked(reconcileReturn).mockResolvedValueOnce("inactive");
  findUnique.mockResolvedValueOnce(payment).mockResolvedValue({ ...payment, currentAttemptId: "new" });
  const html = await renderReturn();
  expect(html).not.toContain("Checkout ended");
  expect(html).not.toContain("Check payment status");
  expect(html).toContain("Back to transactions");
});
it.each([
  ["Failed", "Wallet declined", "Payment failed"],
  ["Failed", "Checkout session expired", "Checkout expired"],
  ["Paid", null, "Payment confirmed"],
] as const)("shows the saved result after rechecking: %s / %s", async (status, failureReason, title) => {
  findUnique.mockResolvedValueOnce(payment).mockResolvedValue({ ...payment, status, failureReason });
  const html = await renderReturn();
  expect(html).toContain(title);
  expect(html.includes("Continue to appointment")).toBe(status === "Paid");
  if (status === "Failed") expect(html).toContain("contact the registrar before paying again");
});
it("prioritizes a financial hold over the paid status", async () => {
  findUnique.mockResolvedValue({ ...payment, status: "Paid", reviewRequired: true });
  const html = await renderReturn();
  expect(html).toContain("Payment under review");
  expect(html).not.toContain("Continue to appointment");
});
