import { createHash } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { isPaymentStepComplete } from "@/lib/appointment-rules";
import {
  IncompleteStudentProfileError,
  requireCompleteStudentProfile,
} from "@/lib/auth-guards";
import { launchAttempt, reserveAttempt } from "@/lib/checkout-attempts";
import { sendStudentNotificationEmail } from "@/lib/email";
import { recordPaymentEvent, type PaymentActor } from "@/lib/payment-events";
import { lockPayment } from "@/lib/payments";
import prisma from "@/lib/prisma";
import { resolveRecipientEmail } from "@/lib/recipient-email";
import { resolveRequestStaffActor } from "@/lib/request-actor";
import { summarizeDocuments } from "@/lib/request-documents";
import { formatRequestReference } from "@/lib/request-reference";
import {
  canEditDocuments,
  TERMINAL_REQUEST_STATUSES,
  type CheckoutState,
} from "@/lib/request-rules";
import {
  CHANNEL_MAX_AMOUNT,
  isXenditChannel,
  type XenditChannel,
} from "@/lib/xendit";

type Tx = Prisma.TransactionClient;
export interface Confirmation {
  expectedStudentId: string;
  documentIds: string[];
  prices: Record<string, number>;
  channel: "CASH" | XenditChannel;
  submitToken: string;
  edit?: { requestId: string; revision: number };
}

type ConfirmationKey = Pick<
  Confirmation,
  "expectedStudentId" | "submitToken" | "edit"
>;

export interface SavedDestination {
  requestId: string;
  nextStep: "payment" | "appointment";
}

export class ConfirmationValidationError extends Error {
  constructor(
    readonly reason: "account" | "invalid" | "stale",
    message: string,
  ) {
    super(message);
  }
}

export type ConfirmationRejection =
  | { rejected: "documents"; inactive: string[]; overlap: string[] }
  | { rejected: ConfirmationValidationError["reason"] | "channel" };

async function confirmationContext(input: ConfirmationKey) {
  const { session } = await requireCompleteStudentProfile();
  if (input.expectedStudentId !== session.user.id)
    throw new ConfirmationValidationError(
      "account",
      "Your account changed. Refresh before confirming.",
    );
  if (
    typeof input.submitToken !== "string" ||
    !input.submitToken.trim() ||
    input.submitToken.length > 256
  )
    throw new ConfirmationValidationError(
      "invalid",
      "Invalid confirmation token.",
    );
  const externalEventId = `confirmation:${createHash("sha256").update(input.submitToken).digest("hex")}`;
  return { session, externalEventId };
}

export async function nextReference(tx: Tx) {
  const year = new Date().getFullYear();
  const [counter] = await tx.$queryRaw<{ lastNumber: number }[]>`
    INSERT INTO "requestReferenceCounter" ("year", "lastNumber")
    VALUES (${year}, 1)
    ON CONFLICT ("year") DO UPDATE
    SET "lastNumber" = "requestReferenceCounter"."lastNumber" + 1
    RETURNING "lastNumber"
  `;
  return formatRequestReference(year, counter.lastNumber);
}

export function checkoutState(payment: {
  currentAttemptId: string | null;
  currentAttempt: { state: CheckoutState } | null;
  providerCheckoutId: string | null;
}): CheckoutState {
  return (
    payment.currentAttempt?.state ??
    (payment.currentAttemptId || payment.providerCheckoutId
      ? "UNKNOWN"
      : "NONE")
  );
}

export const cashSelection = {
  method: "Cash",
  channel: "CASH",
  cashConfirmed: true,
  status: "Pending",
  failureReason: null,
  provider: null,
  currentAttemptId: null,
  providerCheckoutId: null,
};

function validate({ documentIds, channel, edit }: Confirmation) {
  if (
    !Array.isArray(documentIds) ||
    !documentIds.length ||
    documentIds.some((id) => typeof id !== "string" || !id.trim()) ||
    new Set(documentIds).size !== documentIds.length ||
    (channel !== "CASH" && !isXenditChannel(channel)) ||
    (edit !== undefined &&
      (!edit ||
        typeof edit.requestId !== "string" ||
        !edit.requestId ||
        !Number.isSafeInteger(edit.revision) ||
        edit.revision < 0))
  )
    throw new ConfirmationValidationError(
      "invalid",
      "Invalid request confirmation.",
    );
}

async function replay(
  tx: Tx,
  userId: string,
  input: ConfirmationKey,
  externalEventId: string,
) {
  // The original request token stays immutable. Each edit gets a unique
  // event so even a delayed replay can only resume its own attempt.
  const event = await tx.paymentEvent.findUnique({
    where: { externalEventId },
    select: {
      metadata: true,
      payment: {
        select: {
          status: true,
          channel: true,
          documentRequest: { select: { id: true, userId: true } },
        },
      },
    },
  });
  const original = event
    ? null
    : await tx.documentRequest.findUnique({
        where: { submitToken: input.submitToken },
        select: {
          id: true,
          userId: true,
          payment: { select: { status: true, channel: true } },
        },
      });
  const request = event?.payment.documentRequest ?? original;
  if (!request) return null;
  if (
    request.userId !== userId ||
    (input.edit && input.edit.requestId !== request.id)
  )
    throw new ConfirmationValidationError(
      "invalid",
      "Invalid confirmation token.",
    );
  const data = event?.metadata;
  const attemptId =
    data &&
    typeof data === "object" &&
    !Array.isArray(data) &&
    typeof data.attemptId === "string"
      ? data.attemptId
      : null;
  const payment = event?.payment ?? original?.payment;
  const nextStep: SavedDestination["nextStep"] = isPaymentStepComplete({
    paymentStatus: payment?.status ?? null,
    paymentChannel: payment?.channel ?? null,
  })
    ? "appointment"
    : "payment";
  return { requestId: request.id, attemptId, nextStep };
}

async function lockProfile(tx: Tx, userId: string) {
  // Serialize student mutations while allowing notification foreign-key checks.
  const [profile] = await tx.$queryRaw<{ contactEmail: string | null }[]>`
    SELECT "contactEmail" FROM "studentProfile"
    WHERE "userId"=${userId} AND "isProfileComplete" FOR NO KEY UPDATE`;
  if (!profile)
    throw new IncompleteStudentProfileError(
      "Complete your profile before requesting documents.",
    );
  return profile;
}

// Wait for an in-flight confirmation under the same lock. Looking up a draft
// must never reserve, launch or resume a checkout.
export async function findConfirmation(
  input: ConfirmationKey,
): Promise<SavedDestination | null> {
  const { session, externalEventId } = await confirmationContext(input);
  return prisma.$transaction(async (tx) => {
    await lockProfile(tx, session.user.id);
    const saved = await replay(tx, session.user.id, input, externalEventId);
    return saved
      ? { requestId: saved.requestId, nextStep: saved.nextStep }
      : null;
  });
}

const editInclude = {
  payment: { include: { currentAttempt: true } },
  appointment: { select: { status: true } },
  items: { select: { documentTypeId: true, unitPrice: true } },
} as const;

async function lockedEdit(
  tx: Tx,
  userId: string,
  edit: NonNullable<Confirmation["edit"]>,
  observed: {
    id: string;
    currentAttemptId: string | null;
    updatedAt: Date;
  } | null,
) {
  if (!observed)
    throw new ConfirmationValidationError("stale", "Request not found.");
  await lockPayment(tx, observed.id);
  const request = await tx.documentRequest.findUnique({
    where: { id: edit.requestId, userId },
    include: editInclude,
  });
  const payment = request?.payment;
  if (
    !request ||
    request.userId !== userId ||
    !payment ||
    payment.id !== observed.id ||
    request.revision !== edit.revision ||
    payment.currentAttemptId !== observed.currentAttemptId ||
    Number(payment.updatedAt) !== Number(observed.updatedAt) ||
    !canEditDocuments({
      requestStatus: request.status,
      paymentStatus: payment.status,
      appointmentStatus: request.appointment?.status,
      cashConfirmed: payment.cashConfirmed,
      checkout: checkoutState(payment),
    })
  )
    throw new ConfirmationValidationError(
      "stale",
      "Refresh this request before editing documents.",
    );
  return { ...request, payment };
}

interface Saved extends SavedDestination {
  attemptId: string | null;
  notice?: {
    names: string[];
    reference: string;
    total: number;
    contactEmail: string | null;
  };
}

export async function saveConfirmation(input: Confirmation) {
  const { session, externalEventId } = await confirmationContext(input);
  validate(input);
  const staff = await resolveRequestStaffActor(session);
  const { user } = session;
  const actor: PaymentActor = staff
    ? { type: "Admin", userId: staff.id, name: staff.name }
    : { type: "Student", userId: user.id, name: user.name ?? user.email };
  const { documentIds, channel, submitToken, edit } = input;
  const observed = edit
    ? await prisma.documentRequest.findUnique({
        where: { id: edit.requestId, userId: user.id },
        select: {
          payment: {
            select: { id: true, currentAttemptId: true, updatedAt: true },
          },
        },
      })
    : null;

  const result = await prisma.$transaction(
    async (
      tx,
    ): Promise<
      Saved | ConfirmationRejection | { review: Record<string, number> }
    > => {
      const profile = await lockProfile(tx, user.id);
      const existing = await replay(tx, user.id, input, externalEventId);
      if (existing) return existing;
      const previous = edit
        ? await lockedEdit(tx, user.id, edit, observed?.payment ?? null)
        : null;
      const conflicts = await tx.documentRequest.findMany({
        where: {
          userId: user.id,
          status: { notIn: TERMINAL_REQUEST_STATUSES },
          ...(previous && { id: { not: previous.id } }),
          items: { some: { documentTypeId: { in: documentIds } } },
        },
        select: {
          items: {
            where: { documentTypeId: { in: documentIds } },
            select: { documentTypeId: true },
          },
        },
      });
      const blocked = new Set(
        conflicts.flatMap(({ items }) =>
          items.map((item) => item.documentTypeId),
        ),
      );

      await tx.$queryRaw`SELECT id FROM "documentType" WHERE id IN (${Prisma.join(documentIds)}) ORDER BY id FOR SHARE`;
      const documents = await tx.documentType.findMany({
        where: { id: { in: documentIds }, isActive: true },
        select: { id: true, name: true, price: true },
      });
      const byId = new Map(documents.map((doc) => [doc.id, doc]));
      const inactive = documentIds.filter((id) => !byId.has(id));
      const overlap = documentIds.filter(
        (id) => byId.has(id) && blocked.has(id),
      );
      if (inactive.length || overlap.length)
        return { rejected: "documents", inactive, overlap };
      const unchanged =
        previous &&
        previous.items.length === documentIds.length &&
        previous.items.every((item) => byId.has(item.documentTypeId));
      const ordered = documentIds.map((id) => byId.get(id)!);
      const items = unchanged
        ? previous.items
        : ordered.map((doc) => ({
            documentTypeId: doc.id,
            unitPrice: doc.price,
          }));
      if (
        !unchanged &&
        ordered.some((doc) => input.prices?.[doc.id] !== doc.price)
      ) {
        return {
          review: Object.fromEntries(ordered.map((doc) => [doc.id, doc.price])),
        };
      }
      const totalPrice = unchanged
        ? previous.totalPrice
        : items.reduce((sum, item) => sum + item.unitPrice, 0);
      if (
        channel !== "CASH" &&
        (totalPrice <= 0 || totalPrice > CHANNEL_MAX_AMOUNT[channel])
      )
        return { rejected: "channel" };

      const request = previous
        ? await tx.documentRequest.update({
            where: { id: previous.id },
            data: {
              totalPrice,
              revision: { increment: 1 },
              ...(!unchanged && { items: { deleteMany: {}, create: items } }),
            },
          })
        : await tx.documentRequest.create({
            data: {
              userId: user.id,
              referenceNumber: await nextReference(tx),
              submitToken,
              totalPrice,
              submittedByStaffId: staff?.id ?? null,
              submittedByStaffName: staff?.name ?? null,
              submittedByStaffRole: staff?.role ?? null,
              items: { create: items },
            },
          });
      const payment =
        previous?.payment ??
        (await tx.payment.create({
          data: { documentRequestId: request.id, amount: totalPrice },
        }));
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          amount: totalPrice,
          referenceNumber: payment.referenceNumber ?? payment.id,
          status: "Pending",
          failureReason: null,
          currentAttemptId: null,
          providerCheckoutId: null,
          ...(channel === "CASH" && cashSelection),
        },
      });
      const attemptId =
        channel === "CASH"
          ? null
          : await reserveAttempt(tx, payment.id, channel, request.revision);
      await recordPaymentEvent(tx, {
        paymentId: payment.id,
        type: previous ? "DOCUMENTS_REVISED" : "CREATED",
        fromStatus: previous?.payment.status ?? null,
        toStatus: "Pending",
        amount: totalPrice,
        actor,
        source: previous ? "student_flow" : "request_created",
        externalEventId,
        // Cross-owner token collisions must roll back the entire confirmation.
        rejectDuplicate: true,
        message: previous
          ? "Request selection reconfirmed."
          : "Payment created with document request.",
        metadata: {
          revision: request.revision,
          oldItems: previous?.items ?? [],
          newItems: items,
          channel,
          attemptId,
        },
      });
      await recordPaymentEvent(tx, {
        paymentId: payment.id,
        type: "METHOD_SELECTED",
        fromStatus: "Pending",
        toStatus: "Pending",
        amount: totalPrice,
        actor,
        source: "student_flow",
        message: `Selected ${channel}.`,
        metadata: { channel, attemptId },
      });
      return {
        requestId: request.id,
        nextStep: channel === "CASH" ? "appointment" : "payment",
        attemptId,
        notice: previous
          ? undefined
          : {
              names: ordered.map((doc) => doc.name),
              reference: request.referenceNumber,
              total: totalPrice,
              contactEmail: profile.contactEmail,
            },
      };
    },
  );
  if ("review" in result || "rejected" in result) return result;
  const { requestId, attemptId, notice } = result;
  let checkoutUrl: string | null = null;
  try {
    if (attemptId) checkoutUrl = await launchAttempt(attemptId);
  } catch (error) {
    console.error("Could not launch saved checkout", error);
  }
  if (notice) {
    try {
      await sendStudentNotificationEmail({
        to: resolveRecipientEmail(notice.contactEmail, user.email),
        studentName: user.name ?? "Student",
        subject: `We received your ${summarizeDocuments(notice.names)} request`,
        title: "Request received",
        message: `We received your request for ${notice.names.join(", ")}.`,
        tone: "info",
        badgeText: "Pending",
        details: [
          { label: "Reference", value: notice.reference },
          { label: "Documents", value: notice.names.join(", ") },
          { label: "Total", value: `₱${notice.total.toLocaleString()}` },
        ],
        actionLabel: "Continue your request",
        actionPath: `/dashboard/requests/${requestId}`,
      });
    } catch (error) {
      console.error("Could not notify student about saved request", error);
    }
  }
  return { requestId, checkoutUrl, nextStep: result.nextStep };
}
