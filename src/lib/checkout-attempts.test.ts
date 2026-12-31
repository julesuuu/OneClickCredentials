import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/xendit/webhook/route";
import { sendStudentNotificationEmail } from "@/lib/email";
import prisma from "@/lib/prisma";
import {
  cancelSession,
  createSession,
  getSession,
  XenditError,
} from "./xendit";
import {
  checkCheckout,
  launchAttempt,
  reconcileSession,
  reserveAttempt,
  reconcileReturn,
} from "./checkout-attempts";

vi.mock("./xendit", async (original) => ({
  ...(await original<typeof import("./xendit")>()),
  createSession: vi.fn(),
  getSession: vi.fn(),
  cancelSession: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ default: {} }));
vi.mock("@/lib/email", () => ({ sendStudentNotificationEmail: vi.fn() }));

const session = {
  payment_session_id: "ps",
  reference_id: "a",
  status: "ACTIVE" as const,
  amount: 500,
  currency: "PHP",
  payment_id: null,
  payment_link_url: "https://checkout.test",
};
const completed = {
  ...session,
  status: "COMPLETED" as const,
  payment_id: "py",
};
const attempt = {
  id: "a",
  paymentId: "p",
  channel: "GCASH",
  revision: 0,
  amount: 500,
  state: "ACTIVE",
  providerSessionId: "ps" as string | null,
};
const payment = {
  id: "p",
  currentAttemptId: "a",
  currentAttempt: attempt,
  amount: 500,
  channel: "GCASH",
  documentRequestId: "r",
  providerCheckoutId: "ps" as string | null,
  providerPaymentId: null as string | null,
  status: "Pending",
  documentRequest: {
    revision: 0,
    status: "Pending",
    items: [],
    userId: "u",
    user: {
      email: "student@example.test",
      emailVerified: true,
      studentProfile: { id: "profile" },
    },
  },
};
const markPaid = vi.fn();
const findOwner = vi.fn();
const events = vi.fn();
const updateAttempt = vi.fn();
const notice = vi.fn();
beforeEach(() => {
  vi.resetAllMocks();
  findOwner.mockResolvedValue(null);
  vi.mocked(cancelSession).mockResolvedValue(undefined);
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://app.test");
  vi.stubEnv("XENDIT_SECRET_KEY", "xnd_development_test");
  Object.assign(attempt, { id: "a", state: "ACTIVE", providerSessionId: "ps" });
  Object.assign(payment, {
    reviewRequired: false,
    currentAttemptId: "a",
    providerPaymentId: null,
    providerCheckoutId: "ps",
    status: "Pending",
  });
  payment.documentRequest.revision = 0;
  const update = ({ data }: { data: object }) =>
    Object.assign(payment, Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== undefined),
    ));
  markPaid.mockImplementation((args) => {
    update(args);
    return { count: 1 };
  });
  updateAttempt.mockImplementation(({ where, data }) => {
    if (typeof where.state === "string" && where.state !== attempt.state)
      return { count: 0 };
    Object.assign(attempt, data);
    return { count: 1 };
  });
  Object.assign(prisma, {
    $transaction: (fn: (tx: typeof prisma) => unknown) => fn(prisma),
    $queryRaw: vi.fn(),
    notification: { create: notice },
    payment: {
      findUnique: async ({
        where,
      }: {
        where: { providerPaymentId?: string };
      }) =>
        where.providerPaymentId ? findOwner(where.providerPaymentId) : payment,
      update,
      updateMany: markPaid,
    },
    checkoutAttempt: {
      findUnique: async ({
        where,
      }: {
        where: { providerSessionId?: string; id?: string };
      }) =>
        where.providerSessionId === attempt.providerSessionId ||
        where.id === attempt.id
          ? { ...attempt, payment }
          : null,
      updateMany: updateAttempt,
      create: vi.fn(),
    },
    paymentEvent: {
      createMany: events,
    },
  });
});
afterEach(() => vi.unstubAllEnvs());
function starting() {
  attempt.state = "STARTING";
  attempt.providerSessionId = payment.providerCheckoutId = null;
}
it("commits a staff-visible claim before calling the configured provider", async () => {
  starting();
  vi.stubEnv("XENDIT_SECRET_KEY", "opaque-mock-key");
  const transaction = vi.spyOn(prisma, "$transaction");
  vi.mocked(createSession).mockResolvedValue(session);
  expect(await launchAttempt("a")).toBe(session.payment_link_url);
  expect(events).toHaveBeenNthCalledWith(1, {
    data: [
      expect.objectContaining({
        type: "CHECKOUT_CLAIMED",
        externalEventId: "attempt:a:claimed",
      }),
    ],
    skipDuplicates: true,
  });
  expect(transaction.mock.invocationCallOrder[0]).toBeLessThan(
    updateAttempt.mock.invocationCallOrder[0],
  );
  expect(events.mock.invocationCallOrder[0]).toBeLessThan(
    vi.mocked(createSession).mock.invocationCallOrder[0],
  );
  transaction.mockRestore();
});
it("never posts if the claim event fails", async () => {
  starting();
  events.mockRejectedValueOnce(new Error("rollback"));
  await expect(launchAttempt("a")).rejects.toThrow("rollback");
  expect(createSession).not.toHaveBeenCalled();
});
it.each(["existing", "concurrent"])(
  "reviews %s provider payment identity conflicts",
  async (race) => {
    findOwner.mockResolvedValue({ id: "other" });
    if (race === "concurrent") {
      findOwner.mockResolvedValueOnce(null);
      markPaid.mockImplementationOnce(() => {
        attempt.state = "ACTIVE"; // transaction rollback
        throw Object.assign(new Error("unique"), { code: "P2002" });
      });
    }
    expect(await reconcileSession(completed)).toBe("review");
    expect(payment.status).toBe("Pending");
    expect(attempt.state).toBe("UNKNOWN");
    expect(markPaid).toHaveBeenCalledTimes(race === "concurrent" ? 1 : 0);
    expect(events).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          type: "CHECKOUT_REVIEW",
          externalEventId: expect.stringMatching(/^xendit:ps:review:[a-f0-9]{64}$/),
        }),
      ],
      skipDuplicates: true,
    });
  },
);
it("keeps an early payment identity conflict locked after a stale ACTIVE creation response", async () => {
  starting();
  findOwner.mockResolvedValue({ id: "other" });
  vi.mocked(createSession).mockImplementation(async () => {
    await reconcileSession(completed);
    return session;
  });
  expect(await launchAttempt("a")).toBeNull();
  expect(attempt.state).toBe("UNKNOWN");
  expect(attempt.providerSessionId).toBe("ps");
  vi.mocked(getSession).mockResolvedValue(session);
  expect(await checkCheckout("p", true)).toBe("UNKNOWN");
  expect(cancelSession).not.toHaveBeenCalled();
  expect(await launchAttempt("a")).toBeNull();
  expect(await reconcileSession({ ...session, status: "EXPIRED" })).toBe(
    "review",
  );
  expect(attempt.state).toBe("UNKNOWN");
  expect(events.mock.calls.map(([input]) => input.data[0].type)).toEqual([
    "CHECKOUT_CLAIMED",
    "CHECKOUT_REVIEW",
  ]);
  expect(markPaid).not.toHaveBeenCalled();
});
it("resumes a bound UNKNOWN without a review event", async () => {
  attempt.state = "UNKNOWN";
  vi.mocked(getSession).mockResolvedValue(session);
  expect(await launchAttempt("a")).toBe(session.payment_link_url);
  expect(attempt.state).toBe("ACTIVE");
});
it.each(["EXPIRED", "CANCELED"] as const)(
  "ignores superseded %s returns on a paid request",
  async (status) => {
    payment.currentAttemptId = "new";
    payment.status = "Paid";
    vi.mocked(getSession).mockResolvedValue({ ...session, status });
    expect(await reconcileReturn("p", "a")).toBe("inactive");
    expect(events).not.toHaveBeenCalled();
    expect(markPaid).not.toHaveBeenCalled();
  },
);
it("timeout blocks retry", async () => {
  starting();
  vi.mocked(createSession).mockRejectedValue(new Error("timeout"));
  expect(await launchAttempt("a")).toBeNull();
  expect(await launchAttempt("a")).toBeNull();
  expect(createSession).toHaveBeenCalledTimes(1);
  expect(attempt.state).toBe("UNKNOWN");
  await expect(reserveAttempt(prisma, "p", "GCASH", 0)).rejects.toThrow();
  expect(events).toHaveBeenCalled();
});
it("does not restart the registrar wait when rechecking an unbound timeout", async () => {
  starting();
  vi.mocked(createSession).mockRejectedValueOnce(new Error("connection lost"));
  await launchAttempt("a");
  expect(attempt.state).toBe("UNKNOWN");
  updateAttempt.mockClear();
  events.mockClear();
  expect(await checkCheckout("p", false, "a")).toBe("UNKNOWN");
  expect(await checkCheckout("p", true, "a")).toBe("UNKNOWN");
  expect(updateAttempt).not.toHaveBeenCalled();
  expect(events).not.toHaveBeenCalled();
  expect(cancelSession).not.toHaveBeenCalled();
  await expect(reserveAttempt(prisma, "p", "GCASH", 0)).rejects.toThrow();
});
it("active same channel resumes", async () => {
  vi.mocked(getSession).mockResolvedValue(session);
  expect(await reserveAttempt(prisma, "p", "GCASH", 0)).toBe("a");
  expect(await launchAttempt("a")).toBe(session.payment_link_url);
  expect(createSession).not.toHaveBeenCalled();
  await expect(reserveAttempt(prisma, "p", "QRPH", 0)).rejects.toThrow();
});
it("reserves once, then claims one POST for competing launches", async () => {
  attempt.state = "INACTIVE";
  vi.mocked(prisma.checkoutAttempt.create).mockImplementationOnce(() => {
    starting();
    return attempt as never;
  });
  expect(await reserveAttempt(prisma, "p", "GCASH", 0)).toBe("a");
  expect(await reserveAttempt(prisma, "p", "GCASH", 0)).toBe("a");
  expect(prisma.checkoutAttempt.create).toHaveBeenCalledOnce();
  vi.mocked(createSession).mockResolvedValue(session);
  await Promise.all([launchAttempt("a"), launchAttempt("a")]);
  expect(createSession).toHaveBeenCalledOnce();
  expect(createSession).toHaveBeenCalledWith(
    expect.objectContaining({ attemptId: "a", paymentId: "p" }),
  );
});
it("only unlocks once cancellation is verified", async () => {
  vi.mocked(getSession)
    .mockResolvedValueOnce(session)
    .mockResolvedValueOnce(session);
  expect(await checkCheckout("p", true)).toBe("ACTIVE");
  vi.mocked(getSession).mockResolvedValue({ ...session, status: "CANCELED" });
  expect(await checkCheckout("p", false)).toBe("INACTIVE");
  expect(attempt.state).toBe("INACTIVE");
  expect(payment.status).not.toBe("Paid");
  expect(markPaid).not.toHaveBeenCalled();
});
it("ends an unclaimed reservation without ever posting it to Xendit", async () => {
  starting();
  expect(await checkCheckout("p", false, "a")).toBe("STARTING");
  expect(await checkCheckout("p", true, "a")).toBe("INACTIVE");
  expect(await checkCheckout("p", true, "a")).toBe("INACTIVE");
  expect(await launchAttempt("a")).toBeNull();
  expect(createSession).not.toHaveBeenCalled();
  expect(cancelSession).not.toHaveBeenCalled();
  expect(events.mock.calls.map(([input]) => input.data[0].type)).toEqual(["CHECKOUT_INACTIVE"]);
});
it("keeps a reservation locked if launch wins the race with End checkout", async () => {
  starting();
  updateAttempt.mockImplementationOnce(() => {
    attempt.state = "UNKNOWN";
    return { count: 0 };
  });
  expect(await checkCheckout("p", true, "a")).toBe("UNKNOWN");
  expect(updateAttempt).toHaveBeenCalledWith({
    where: expect.objectContaining({
      id: "a", paymentId: "p", state: "STARTING", providerSessionId: null,
      payment: expect.objectContaining({ currentAttemptId: "a", reviewRequired: false }),
    }),
    data: { state: "INACTIVE" },
  });
  expect(events).not.toHaveBeenCalled();
  expect(cancelSession).not.toHaveBeenCalled();
});
it("cancel error requires recheck", async () => {
  vi.mocked(getSession)
    .mockResolvedValueOnce(session)
    .mockRejectedValueOnce(new Error());
  vi.mocked(cancelSession).mockRejectedValue(new Error());
  expect(await checkCheckout("p", true)).toBe("UNKNOWN");
  expect(getSession).toHaveBeenCalledTimes(2);
  expect(attempt.state).toBe("UNKNOWN");
});
it("completed wins over cancel", async () => {
  vi.mocked(getSession)
    .mockResolvedValueOnce(session)
    .mockResolvedValueOnce(completed);
  expect(await checkCheckout("p", true)).toBe("COMPLETED");
  expect(cancelSession).toHaveBeenCalledOnce();
  expect(payment.status).toBe("Paid");
});
it("definite rejection unlocks", async () => {
  starting();
  vi.mocked(createSession).mockRejectedValue(
    new XenditError("bad request", "API_VALIDATION_ERROR", 400),
  );
  expect(await launchAttempt("a")).toBeNull();
  expect(attempt.state).toBe("INACTIVE");
  expect(events).toHaveBeenCalledWith(expect.objectContaining({
    data: [expect.objectContaining({ message: expect.stringContaining("API_VALIDATION_ERROR") })],
  }));
});
it("old equal-price success", async () => {
  payment.documentRequest.revision++;
  const result = await reconcileSession(completed);
  expect(result).toBe("review");
  expect(markPaid).not.toHaveBeenCalled();
  expect(events).toHaveBeenCalledWith(
    expect.objectContaining({
      data: [expect.objectContaining({ type: "CHECKOUT_REVIEW" })],
      skipDuplicates: true,
    }),
  );
});
it("settles once after a delayed callback, redelivery and a return-page refresh", async () => {
  vi.stubEnv("XENDIT_WEBHOOK_TOKEN", "test-token");
  const callback = () => POST(new Request("https://app.test/api/xendit/webhook", {
    method: "POST",
    headers: { "x-callback-token": "test-token" },
    body: JSON.stringify({
      event: "payment_session.completed",
      data: { payment_session_id: "ps", payment_id: "unverified", amount: 1 },
    }),
  }));
  vi.mocked(getSession).mockResolvedValueOnce(session).mockResolvedValue(completed);
  expect((await callback()).status).toBe(503);
  expect(payment.status).toBe("Pending");
  expect(events).not.toHaveBeenCalled();
  expect(notice).not.toHaveBeenCalled();
  expect(sendStudentNotificationEmail).not.toHaveBeenCalled();
  expect((await callback()).status).toBe(200);
  expect((await callback()).status).toBe(200);
  expect(await reconcileReturn("p", "a")).toBe("paid");
  expect(payment).toMatchObject({ status: "Paid", providerPaymentId: "py" });
  expect(markPaid).toHaveBeenCalledOnce();
  expect(events).toHaveBeenCalledOnce();
  expect(notice).toHaveBeenCalledOnce();
  expect(sendStudentNotificationEmail).toHaveBeenCalledOnce();
});
it("retains a payment ID first supplied after a verified session was paid", async () => {
  expect(await reconcileSession({ ...completed, payment_id: null })).toBe("paid");
  expect(await reconcileSession(completed, "return_page")).toBe("paid");
  expect(payment.providerPaymentId).toBe("py");
  expect(await reconcileSession({ ...completed, payment_id: "other" })).toBe("review");
  expect(payment).toMatchObject({ status: "Paid", providerPaymentId: "py", reviewRequired: true });
  expect(markPaid).toHaveBeenCalledOnce();
  expect(notice).toHaveBeenCalledOnce();
  expect(sendStudentNotificationEmail).toHaveBeenCalledOnce();
});
it.each(["existing", "concurrent"])("holds a delayed ID with a %s owner", async (race) => {
  await reconcileSession({ ...completed, payment_id: null }, "return_page");
  findOwner.mockResolvedValue({ id: "other" });
  if (race === "concurrent") {
    findOwner.mockResolvedValueOnce(null);
    vi.spyOn(prisma.payment, "update").mockRejectedValueOnce(
      Object.assign(new Error("unique"), { code: "P2002" }),
    );
  }
  expect(await reconcileSession(completed)).toBe("review");
  expect(payment).toMatchObject({ status: "Paid", providerPaymentId: null, reviewRequired: true });
  expect(events.mock.calls.map(([input]) => input.data[0].type)).toEqual([
    "PAID", "CHECKOUT_REVIEW",
  ]);
  expect(notice).toHaveBeenCalledOnce();
});
it("keeps a late settlement after expiry on hold without issuing a paid notice", async () => {
  const expired = { ...session, status: "EXPIRED" as const };
  expect(await reconcileSession(expired)).toBe("inactive");
  expect(await reconcileSession(expired)).toBe("inactive");
  expect(await reconcileSession(completed)).toBe("review");
  expect(payment).toMatchObject({ status: "Failed", reviewRequired: true });
  await expect(reserveAttempt(prisma, "p", "GCASH", 0)).rejects.toThrow();
  expect(events.mock.calls.map(([input]) => input.data[0].type)).toEqual([
    "FAILED", "CHECKOUT_REVIEW",
  ]);
  expect(notice).toHaveBeenCalledOnce();
  const guidance = expect.stringContaining("contact the registrar before paying again");
  expect(notice).toHaveBeenCalledWith({
    data: expect.objectContaining({ type: "PAYMENT_FAILED", message: guidance }),
  });
  expect(sendStudentNotificationEmail).toHaveBeenCalledOnce();
  expect(sendStudentNotificationEmail).toHaveBeenCalledWith(expect.objectContaining({
    message: guidance, actionLabel: "View Transactions", actionPath: "/dashboard/transactions",
  }));
});
it("holds a mismatched amount and blocks another online checkout", async () => {
  expect(await reconcileSession({ ...completed, amount: 499 })).toBe("review");
  expect(payment).toMatchObject({ status: "Pending", reviewRequired: true });
  expect(await checkCheckout("p", true)).toBe("UNKNOWN");
  await expect(reserveAttempt(prisma, "p", "GCASH", 0)).rejects.toThrow();
  expect(events).toHaveBeenCalledWith(expect.objectContaining({
    data: [expect.objectContaining({ type: "AMOUNT_MISMATCH" })],
  }));
  expect(markPaid).not.toHaveBeenCalled();
  expect(notice).not.toHaveBeenCalled();
});
it("currency mismatch", async () => {
  expect(await reconcileSession({ ...completed, currency: "USD" })).toBe(
    "review",
  );
  expect(markPaid).not.toHaveBeenCalled();
});
it("early callback before session binding", async () => {
  starting();
  vi.mocked(createSession).mockImplementation(async () => {
    expect(attempt.state).toBe("UNKNOWN");
    await reconcileSession(completed);
    return session;
  });
  await launchAttempt("a");
  expect(attempt.providerSessionId).toBe("ps");
  expect(attempt.state).toBe("COMPLETED");
  expect(payment.status).toBe("Paid");
});
it("stale return-page read goes to review", async () => {
  vi.mocked(getSession).mockImplementation(async () => {
    payment.currentAttemptId = "replacement";
    return completed;
  });
  expect(await reconcileReturn("p", "a")).toBe("review");
  expect(markPaid).not.toHaveBeenCalled();
});
it("matches a legacy reference only by bound session", async () => {
  payment.currentAttemptId = attempt.id = "legacy:ps";
  expect(await reconcileSession({ ...completed, reference_id: "p" })).toBe(
    "paid",
  );
});
