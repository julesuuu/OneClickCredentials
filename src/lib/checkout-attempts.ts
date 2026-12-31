import { createHash } from "node:crypto";
import type { CheckoutAttempt, Prisma } from "@/generated/prisma/client";
import { DATABASE_CONNECTION_TIMEOUT_MS } from "@/lib/database-config";
import { recordPaymentEvent } from "@/lib/payment-events";
import { canStartCheckout, validatePaymentAmount } from "@/lib/payment-rules";
import {
  lockPayment,
  markFailed,
  markPaid,
  notifyFailed,
  notifyPaid,
} from "@/lib/payments";
import prisma from "@/lib/prisma";
import { summarizeDocuments } from "@/lib/request-documents";
import type { CheckoutState } from "@/lib/request-rules";
import {
  cancelSession,
  CHANNEL_MAX_AMOUNT,
  createSession,
  getSession,
  isXenditChannel,
  XenditError,
  type XenditChannel,
  type XenditSession,
} from "@/lib/xendit";

type Tx = Prisma.TransactionClient;
type Outcome = "paid" | "inactive" | "review" | "pending";
type Source = "webhook" | "return_page" | "system" | "student_checkout";

export async function reserveAttempt(
  tx: Tx,
  paymentId: string,
  channel: XenditChannel,
  revision: number,
): Promise<string> {
  await lockPayment(tx, paymentId);
  const payment = await tx.payment.findUnique({
    where: { id: paymentId },
    include: { currentAttempt: true, documentRequest: true },
  });
  if (
    !payment || payment.reviewRequired ||
    !canStartCheckout(payment.status, payment.documentRequest.status) ||
    revision !== payment.documentRequest.revision ||
    !isXenditChannel(channel) ||
    payment.amount <= 0 ||
    payment.amount > CHANNEL_MAX_AMOUNT[channel]
  ) {
    throw new Error("Refresh this request and check the payment amount.");
  }
  const current = payment.currentAttempt;
  if (current && current.state !== "INACTIVE") {
    if (
      current.channel === channel &&
      current.revision === revision &&
      current.amount === payment.amount &&
      ["ACTIVE", "STARTING"].includes(current.state)
    ) {
      return current.id;
    }
    throw new Error("Check the previous checkout before starting another.");
  }
  const attempt = await tx.checkoutAttempt.create({
    data: {
      paymentId,
      channel,
      revision,
      amount: payment.amount,
      state: "STARTING",
    },
  });
  await tx.payment.update({
    where: { id: paymentId },
    data: {
      currentAttemptId: attempt.id,
      providerCheckoutId: null,
      provider: "xendit",
      method: "Online",
      channel,
      failureReason: null,
      status: "Pending",
      referenceNumber: payment.referenceNumber ?? paymentId,
    },
  });
  return attempt.id;
}

async function recordProblem(attempt: CheckoutAttempt, rejected = false, error?: unknown) {
  const { paymentId, id, providerSessionId } = attempt;
  // Keep provider diagnostics without logging raw responses or customer details.
  const code = error instanceof XenditError && /^[A-Z0-9_]{1,80}$/.test(error.code ?? "")
    ? error.code : null;
  const detail = error instanceof XenditError
    ? ` HTTP ${error.status}${code ? ` (${code})` : ""}.`
    : error instanceof Error && error.name === "TimeoutError" ? " Request timed out." : "";
  await prisma.$transaction(async (tx) => {
    await lockPayment(tx, paymentId);
    const changed = await tx.checkoutAttempt.updateMany({
      where: { id, providerSessionId, state: { in: ["ACTIVE", "UNKNOWN"] } },
      data: { state: rejected ? "INACTIVE" : "UNKNOWN" },
    });
    if (!changed.count) return;
    await recordPaymentEvent(tx, {
      paymentId,
      amount: attempt.amount,
      source: "system",
      actor: { type: "System" },
      type: rejected ? "CHECKOUT_INACTIVE" : "CHECKOUT_UNKNOWN",
      message: rejected
        ? `Checkout creation rejected.${detail}`
        : `Verify checkout ${providerSessionId ?? id} with Xendit before retrying.${detail}`,
      externalEventId: `attempt:${id}:${rejected ? "rejected" : "unknown"}`,
      metadata: { attemptId: id, providerSessionId },
    });
  });
}

function matches(attempt: CheckoutAttempt, session: XenditSession) {
  if (!session.payment_session_id) return false;
  if (
    attempt.providerSessionId &&
    attempt.providerSessionId !== session.payment_session_id
  )
    return false;
  return attempt.id.startsWith("legacy:")
    ? attempt.providerSessionId === session.payment_session_id &&
        session.reference_id === attempt.paymentId
    : session.reference_id === attempt.id;
}

export async function launchAttempt(id: string): Promise<string | null> {
  const attempt = await prisma.checkoutAttempt.findUnique({
    where: { id },
    include: {
      payment: {
        include: {
          documentRequest: {
            include: {
              items: { select: { documentType: { select: { name: true } } } },
            },
          },
        },
      },
    },
  });
  if (!attempt || attempt.payment.reviewRequired || attempt.payment.currentAttemptId !== id) return null;
  const { payment, paymentId, amount, channel, providerSessionId } = attempt;
  const request = payment.documentRequest;
  if (
    !canStartCheckout(payment.status, request.status) ||
    amount !== payment.amount ||
    request.revision !== attempt.revision ||
    !isXenditChannel(channel)
  )
    return null;

  let session: XenditSession;
  if (providerSessionId && ["ACTIVE", "UNKNOWN"].includes(attempt.state)) {
    try {
      session = await getSession(providerSessionId);
    } catch {
      await recordProblem(attempt);
      return null;
    }
  } else {
    if (attempt.state !== "STARTING") return null;
    // Commit the claim before HTTP. Even a crash after sending cannot replay a POST.
    const claimed = await prisma.$transaction(async (tx) => {
      await lockPayment(tx, paymentId);
      const updated = await tx.checkoutAttempt.updateMany({
        where: {
          id,
          state: "STARTING",
          providerSessionId: null,
          payment: {
            reviewRequired: false,
            currentAttemptId: id,
            amount,
            documentRequest: { revision: attempt.revision },
          },
        },
        data: { state: "UNKNOWN" },
      });
      if (!updated.count) return false;
      await recordPaymentEvent(tx, {
        paymentId,
        amount,
        actor: { type: "System" },
        source: "student_checkout",
        type: "CHECKOUT_CLAIMED",
        message: `Awaiting Xendit confirmation. If unresolved, verify reference ${id} before retrying.`,
        metadata: { attemptId: id, channel },
        externalEventId: `attempt:${id}:claimed`,
      });
      return true;
    });
    if (!claimed) return null;
    const base = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "");
    if (!base || !process.env.XENDIT_SECRET_KEY) {
      await recordProblem(attempt, true);
      return null;
    }
    try {
      session = await createSession({
        paymentId,
        attemptId: id,
        amount,
        channel,
        description: summarizeDocuments(
          request.items.map((item) => item.documentType.name),
        ),
        successUrl: `${base}/dashboard/payments/success?paymentId=${paymentId}&attemptId=${id}`,
        cancelUrl: `${base}/dashboard/requests/${request.id}?step=payment`,
      });
    } catch (error) {
      const rejected =
        error instanceof XenditError &&
        [400, 401, 403, 422].includes(error.status) &&
        [
          "API_VALIDATION_ERROR",
          "INVALID_API_KEY",
          "INVALID_REQUEST",
          "REQUEST_FORBIDDEN_ERROR",
        ].includes(error.code ?? "");
      await recordProblem(attempt, rejected, error);
      return null;
    }
  }
  if (!session || !matches(attempt, session)) {
    await recordProblem(attempt);
    return null;
  }
  const result = await reconcileSession(session, "student_checkout");
  if (result !== "pending" || session.status !== "ACTIVE") return null;
  if (!session.payment_link_url) {
    await recordProblem({
      ...attempt,
      providerSessionId: session.payment_session_id,
    });
    return null;
  }
  return session.payment_link_url;
}

interface Transition {
  outcome: Outcome;
  paid?: Awaited<ReturnType<typeof markPaid>>;
  failed?: Awaited<ReturnType<typeof markFailed>>;
}

async function applySession(
  tx: Tx,
  session: XenditSession,
  source: Source,
): Promise<Transition> {
  const sessionId = session.payment_session_id;
  const bySession = await tx.checkoutAttempt.findUnique({
    where: { providerSessionId: sessionId },
  });
  const found =
    bySession ??
    (await tx.checkoutAttempt.findUnique({
      where: { id: session.reference_id },
    }));
  if (!found) {
    console.warn("Unknown Xendit session", sessionId);
    return { outcome: "review" };
  }
  const { paymentId, id } = found;
  await lockPayment(tx, paymentId);
  const attempt = await tx.checkoutAttempt.findUnique({
    where: { id },
    include: { payment: { include: { documentRequest: true } } },
  });
  if (!attempt) return { outcome: "review" };
  const { payment } = attempt;
  const request = payment.documentRequest;
  const current =
    payment.currentAttemptId === id &&
    attempt.revision === request.revision &&
    (!payment.providerCheckoutId || payment.providerCheckoutId === sessionId);
  const context = {
    source,
    actor: {
      type: source === "webhook" ? ("Xendit" as const) : ("System" as const),
    },
    metadata: {
      sessionId,
      attemptId: id,
      revision: attempt.revision,
      currency: session.currency,
      providerPaymentId: session.payment_id,
    },
  };
  async function review(reason: string, mismatch = false): Promise<Transition> {
    // A session may open and later settle during review. Deduplicate identical
    // evidence across webhook/return retries, never distinct provider results.
    const evidence = createHash("sha256").update(JSON.stringify([
      paymentId, id, session.reference_id, session.status, session.payment_id,
      session.amount, session.currency,
    ])).digest("hex");
    // A late confirmation can refer to a previous attempt, even after switching to cash.
    if (!payment.reviewRequired) {
      await tx.payment.update({ where: { id: paymentId }, data: { reviewRequired: true } });
    }
    await recordPaymentEvent(tx, {
      ...context,
      paymentId,
      type: mismatch ? "AMOUNT_MISMATCH" : "CHECKOUT_REVIEW",
      amount: payment.amount,
      fromStatus: payment.status,
      metadata: { ...context.metadata, receivedAmount: session.amount, providerStatus: session.status },
      message: `Review Xendit session ${sessionId}: ${reason}`,
      externalEventId: `xendit:${sessionId}:review:${evidence}`,
    });
    return { outcome: "review" };
  }
  if (!matches(attempt, session)) return review("Session reference conflict.");
  if (payment.reviewRequired) {
    // Preserve new evidence from an in-flight replacement without returning its link.
    if (session.status === "COMPLETED") return review("Confirmation during payment review.");
    if (session.status === "ACTIVE" && !attempt.providerSessionId) {
      await tx.checkoutAttempt.update({
        where: { id }, data: { providerSessionId: sessionId, state: "UNKNOWN" },
      });
      return review("Checkout opened while a payment was under review.");
    }
    return { outcome: "review" };
  }
  if (!current && session.status !== "COMPLETED") {
    // Ignore obsolete returns. A status check must still fail closed if the
    // current attempt changed while the provider request was in flight.
    return { outcome: source === "system" ? "review" : "inactive" };
  }
  const validation = validatePaymentAmount({
    paymentAmount: payment.amount,
    paidAmount: session.amount,
    currency: session.currency,
  });
  const valid = validation.valid && attempt.amount === payment.amount;
  const completedId = session.status === "COMPLETED" ? session.payment_id : null;
  const owner =
    completedId && completedId !== payment.providerPaymentId
      ? await tx.payment.findUnique({
          where: { providerPaymentId: completedId },
          select: { id: true },
        })
      : null;
  const ownedElsewhere = owner && owner.id !== paymentId;
  if (attempt.state === "COMPLETED") {
    if (
      !current || !valid || ownedElsewhere ||
      !["Paid", "Refunded"].includes(payment.status) ||
      (session.payment_id && payment.providerPaymentId &&
        session.payment_id !== payment.providerPaymentId)
    ) {
      return review("Conflicting confirmation for completed checkout.");
    }
    // Xendit can supply the payment ID after the session confirmed. Keep the
    // original settlement and notices; a concurrent owner triggers the P2002 retry.
    if (completedId && !payment.providerPaymentId) {
      await tx.payment.update({
        where: { id: paymentId },
        data: { providerPaymentId: completedId },
      });
    }
    return { outcome: "paid" };
  }
  if (
    !current ||
    !canStartCheckout(payment.status, request.status) ||
    attempt.state === "INACTIVE" ||
    attempt.state === "STARTING" ||
    payment.channel === "CASH"
  ) {
    if (session.status !== "COMPLETED") {
      return {
        outcome:
          source === "return_page" || (current && attempt.state === "INACTIVE")
            ? "inactive"
            : "review",
      };
    }
    if (
      current &&
      valid &&
      payment.method === "Online" &&
      ["Paid", "Refunded"].includes(payment.status) &&
      payment.providerPaymentId &&
      payment.providerPaymentId === session.payment_id
    ) {
      return { outcome: "paid" };
    }
    return review("Payment is no longer payable for this attempt.");
  }
  const ended = session.status === "CANCELED" || session.status === "EXPIRED";
  const identityConflict =
    ownedElsewhere ||
    (session.status === "COMPLETED" &&
      payment.providerPaymentId &&
      payment.providerPaymentId !== session.payment_id);
  const state =
    !valid || identityConflict
      ? "UNKNOWN"
      : ended
        ? "INACTIVE"
        : session.status === "COMPLETED"
          ? "COMPLETED"
          : session.status === "ACTIVE"
            ? "ACTIVE"
            : "UNKNOWN";
  const bound = await tx.checkoutAttempt.updateMany({
    where: {
      id,
      state: attempt.state,
      providerSessionId: attempt.providerSessionId,
    },
    data: { providerSessionId: sessionId, state },
  });
  if (!bound.count) return review("Session binding changed.");
  if (!payment.providerCheckoutId) {
    await tx.payment.update({
      where: { id: paymentId },
      data: { providerCheckoutId: sessionId },
    });
  }
  if (identityConflict) return review("Conflicting provider payment ID.");
  if (!valid)
    return review(
      validation.valid ? "Confirmed amount changed." : validation.reason,
      true,
    );
  if (state === "COMPLETED") {
    const paid = await markPaid(
      tx,
      paymentId,
      {
        providerPaymentId: session.payment_id,
        paymentMethodType: attempt.channel,
      },
      { ...context, externalEventId: `xendit:${sessionId}:paid` },
    );
    if (!paid.transitioned) return review("Could not apply payment.");
    return { outcome: "paid", paid };
  }
  if (ended) {
    const failed =
      session.status === "EXPIRED"
        ? await markFailed(tx, paymentId, "Checkout session expired", {
            ...context,
            externalEventId: `xendit:${sessionId}:expired`,
          })
        : undefined;
    if (!failed?.transitioned)
      await recordPaymentEvent(tx, {
        ...context,
        paymentId,
        type: "CHECKOUT_INACTIVE",
        amount: payment.amount,
        externalEventId: `xendit:${sessionId}:inactive`,
        message: "Checkout ended.",
      });
    return { outcome: "inactive", failed };
  }
  if (state !== "ACTIVE") return review("Unrecognized session state.");
  if (attempt.state !== "ACTIVE")
    await recordPaymentEvent(tx, {
      ...context,
      paymentId,
      type: "CHECKOUT_STARTED",
      amount: payment.amount,
      actor: { type: "Student", userId: request.userId },
      externalEventId: `checkout:${sessionId}`,
      message: "Xendit checkout started.",
      metadata: {
        ...context.metadata,
        channel: attempt.channel,
        paymentSessionId: sessionId,
        method: "Online",
      },
    });
  return { outcome: "pending" };
}

export async function reconcileSession(
  session: XenditSession,
  source: Source = "webhook",
): Promise<Outcome> {
  // Allow the pool's full connection wait without extending an open transaction.
  const reconcile = () =>
    prisma.$transaction((tx) => applySession(tx, session, source), {
      maxWait: DATABASE_CONNECTION_TIMEOUT_MS,
    });
  let result: Transition;
  try {
    result = await reconcile();
  } catch (error) {
    // A concurrent payment can win the unique ID after the ownership read.
    // PostgreSQL aborted this transaction; re-read once in a fresh transaction
    // so the winning owner is visible and the review event can commit.
    if (
      !session.payment_id ||
      session.status !== "COMPLETED" ||
      !(
        typeof error === "object" &&
        error &&
        "code" in error &&
        error.code === "P2002"
      )
    ) {
      throw error;
    }
    result = await reconcile();
  }
  if (result.paid) await notifyPaid(result.paid);
  if (result.failed) await notifyFailed(result.failed);
  return result.outcome;
}

export async function reconcileReturn(
  paymentId: string,
  id: string,
): Promise<Outcome> {
  const attempt = await prisma.checkoutAttempt.findUnique({ where: { id } });
  if (!attempt || attempt.paymentId !== paymentId || !attempt.providerSessionId)
    return "pending";
  const session = await getSession(attempt.providerSessionId);
  if (session.payment_session_id !== attempt.providerSessionId)
    return "pending";
  return reconcileSession(session, "return_page");
}

async function endReservation(attempt: CheckoutAttempt): Promise<CheckoutState> {
  const { id, paymentId, amount } = attempt;
  return prisma.$transaction(async (tx) => {
    await lockPayment(tx, paymentId);
    // Compete with launchAttempt's claim. Once claimed, a provider session may
    // exist even if its ID has not reached us yet.
    const ended = await tx.checkoutAttempt.updateMany({
      where: {
        id, paymentId, state: "STARTING", providerSessionId: null,
        payment: {
          currentAttemptId: id, reviewRequired: false, status: "Pending",
          method: "Online", providerCheckoutId: null, providerPaymentId: null,
        },
      },
      data: { state: "INACTIVE" },
    });
    if (!ended.count) return "UNKNOWN";
    await recordPaymentEvent(tx, {
      paymentId,
      amount,
      type: "CHECKOUT_INACTIVE",
      source: "student_checkout",
      actor: { type: "System" },
      message: "Checkout ended at the student's request before contacting Xendit.",
      externalEventId: `attempt:${id}:ended`,
      metadata: { attemptId: id },
    });
    return "INACTIVE";
  });
}

export async function checkCheckout(
  paymentId: string,
  endActive: boolean,
  expectedAttemptId?: string | null,
): Promise<CheckoutState> {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { currentAttempt: true },
  });
  if (!payment) throw new Error("Payment not found.");
  if (payment.reviewRequired) return "UNKNOWN";
  if (
    expectedAttemptId !== undefined &&
    expectedAttemptId !== payment.currentAttemptId
  ) {
    throw new Error("Checkout changed. Refresh this request.");
  }
  const attempt = payment.currentAttempt;
  if (!attempt) return "NONE";
  const sessionId = attempt.providerSessionId;
  if (attempt.state === "INACTIVE" || attempt.state === "COMPLETED")
    return attempt.state;
  if (!sessionId && endActive && attempt.state === "STARTING")
    return endReservation(attempt);
  // Repeated status checks must not reset updatedAt and postpone staff recovery.
  if (!sessionId) return attempt.state;
  const verify = async (): Promise<CheckoutState> => {
    const session = await getSession(sessionId);
    if (!matches(attempt, session)) throw new Error("Session mismatch");
    const result = await reconcileSession(session, "system");
    if (result === "paid") return "COMPLETED";
    if (result === "inactive") return "INACTIVE";
    return result === "pending" ? "ACTIVE" : "UNKNOWN";
  };
  try {
    const state = await verify();
    if (!endActive || state !== "ACTIVE") return state;
    // Even an unsuccessful cancel can race a completed payment.
    await cancelSession(sessionId).catch(() => undefined);
    return await verify();
  } catch {
    await recordProblem(attempt);
    return "UNKNOWN";
  }
}
