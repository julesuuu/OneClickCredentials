"use server";

import { Prisma } from "@/generated/prisma/client";
import prisma from "@/lib/prisma";
import { requireStudentForRender } from "../student-render";
import { recordPaymentEvent } from "@/lib/payment-events";
import { sendStudentNotificationEmail } from "@/lib/email";
import { resolveRecipientEmail } from "@/lib/recipient-email";
import { summarizeDocuments } from "@/lib/request-documents";
import {
  checkoutState,
  nextReference,
  saveConfirmation,
  type Confirmation,
} from "@/lib/request-confirmation";
import { lockPayment } from "@/lib/payments";
import {
  requireCompleteStudentProfile,
  requireStudent,
} from "@/lib/auth-guards";
import { resolveRequestStaffActor } from "@/lib/request-actor";
import {
  canCancelRequest,
  TERMINAL_REQUEST_STATUSES,
} from "@/lib/request-rules";
import { canCancelPayment } from "@/lib/payment-rules";
import { revalidatePath } from "next/cache";

export type { Confirmation } from "@/lib/request-confirmation";

function p2002Target(error: Prisma.PrismaClientKnownRequestError): string {
  const target = error.meta?.target;
  if (Array.isArray(target)) return target.join(",");
  return typeof target === "string" ? target : "";
}

export async function getMyDocumentRequests() {
  let session;
  try {
    session = await requireStudent();
  } catch {
    return [];
  }

  const requests = await prisma.documentRequest.findMany({
    where: { userId: session.user.id },
    include: {
      items: {
        include: {
          documentType: {
            select: { name: true, description: true, price: true },
          },
        },
      },
      payment: true,
      appointment: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return requests;
}

export async function getBlockedDocumentTypeIds(): Promise<string[]> {
  let session;
  try {
    session = await requireStudentForRender();
  } catch {
    return [];
  }

  const activeRequests = await prisma.documentRequest.findMany({
    where: {
      userId: session.user.id,
      status: { notIn: TERMINAL_REQUEST_STATUSES },
    },
    select: {
      items: {
        select: { documentTypeId: true },
      },
    },
  });

  return Array.from(
    new Set(
      activeRequests.flatMap((request) =>
        request.items.map((item) => item.documentTypeId),
      ),
    ),
  );
}

export async function confirmRequest(
  input: Confirmation,
): Promise<
  | { requestId: string; checkoutUrl: string | null }
  | { review: Record<string, number> }
> {
  return saveConfirmation(input);
}

export async function createDocumentRequest(formData: FormData) {
  // Fresh student guard: staff roles (admin/superadmin, including stale
  // sessions) cannot create requests as a student outside impersonation,
  // and a complete profile is required before any document lookup runs.
  const { session } = await requireCompleteStudentProfile();

  // Trusted impersonation attribution: resolved solely from the provider
  // session's impersonatedBy plus current database state, never from form
  // data. Null for ordinary student submissions; throws Forbidden when the
  // impersonator is no longer a valid staff actor (or the target is staff).
  const staffActor = await resolveRequestStaffActor(session);

  const submitToken = (formData.get("submitToken") as string | null) || null;
  const documentTypeIds = Array.from(
    new Set(
      formData
        .getAll("documentTypeId")
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  );

  if (documentTypeIds.length === 0) {
    throw new Error("Select at least one document");
  }

  const documentTypes = await prisma.documentType.findMany({
    where: { id: { in: documentTypeIds }, isActive: true },
    select: { id: true, name: true, price: true },
  });

  if (documentTypes.length !== documentTypeIds.length) {
    throw new Error("One or more selected documents are no longer available");
  }

  const byId = new Map(documentTypes.map((type) => [type.id, type]));
  const ordered = documentTypeIds.map((id) => byId.get(id)!);
  const documentNames = ordered.map((type) => type.name);
  const totalPrice = ordered.reduce((sum, type) => sum + type.price, 0);

  try {
    const request = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id"
        FROM "studentProfile"
        WHERE "userId" = ${session.user.id}
        FOR NO KEY UPDATE
      `;

      const overlappingRequests = await tx.documentRequest.findMany({
        where: {
          userId: session.user.id,
          status: { notIn: TERMINAL_REQUEST_STATUSES },
          items: {
            some: { documentTypeId: { in: documentTypeIds } },
          },
        },
        select: {
          items: {
            where: { documentTypeId: { in: documentTypeIds } },
            select: { documentType: { select: { name: true } } },
          },
        },
      });

      const overlapNames = Array.from(
        new Set(
          overlappingRequests.flatMap((overlap) =>
            overlap.items.map((item) => item.documentType.name),
          ),
        ),
      );

      if (overlapNames.length > 0) {
        throw new Error(
          `A selected document already has an active request: ${overlapNames.join(", ")}`,
        );
      }

      const referenceNumber = await nextReference(tx);

      const created = await tx.documentRequest.create({
        data: {
          userId: session.user.id,
          referenceNumber,
          totalPrice,
          status: "Pending",
          submitToken,
          submittedByStaffId: staffActor?.id ?? null,
          submittedByStaffName: staffActor?.name ?? null,
          submittedByStaffRole: staffActor?.role ?? null,
          items: {
            create: ordered.map((type) => ({
              documentTypeId: type.id,
              unitPrice: type.price,
            })),
          },
        },
      });

      const payment = await tx.payment.create({
        data: {
          documentRequestId: created.id,
          method: "Cash",
          amount: totalPrice,
          status: "Pending",
        },
      });

      await tx.payment.update({
        where: { id: payment.id },
        data: { referenceNumber: payment.id },
      });

      await recordPaymentEvent(tx, {
        paymentId: payment.id,
        type: "CREATED",
        fromStatus: null,
        toStatus: "Pending",
        amount: payment.amount,
        // During impersonation the payment-created event names the actual
        // staff actor (existing "Admin" actor type covers both staff
        // roles); the request itself stays owned by the student.
        actor: staffActor
          ? { type: "Admin", userId: staffActor.id, name: staffActor.name }
          : {
              type: "Student",
              userId: session.user.id,
              name: session.user.name ?? session.user.email,
            },
        source: "request_created",
        message: "Payment created with document request.",
      });

      return created;
    });

    const studentProfile = await prisma.studentProfile.findUnique({
      where: { userId: session.user.id },
      select: { contactEmail: true },
    });

    await sendStudentNotificationEmail({
      to: resolveRecipientEmail(
        studentProfile?.contactEmail,
        session.user.email,
      ),
      studentName: session.user.name ?? "Student",
      subject: `We received your ${summarizeDocuments(documentNames)} request`,
      title: "Request received",
      message: `We received your request for ${documentNames.join(", ")}. Choose a payment method to continue.`,
      tone: "info",
      badgeText: "Pending",
      details: [
        { label: "Reference", value: request.referenceNumber },
        { label: "Documents", value: documentNames.join(", ") },
        { label: "Total", value: `₱${totalPrice.toLocaleString()}` },
      ],
      actionLabel: "Continue your request",
      actionPath: `/dashboard/requests/${request.id}`,
    });

    return { success: true as const, requestId: request.id };
  } catch (error) {
    // A double submit reuses the token, so the unique index rejects the second
    // insert. Return the request the first attempt created instead of failing.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const target = p2002Target(error);

      if (submitToken && target.includes("submitToken")) {
        const existing = await prisma.documentRequest.findUnique({
          where: { submitToken },
          select: { id: true, userId: true },
        });

        if (existing && existing.userId === session.user.id) {
          return { success: true as const, requestId: existing.id };
        }
      }

      if (target.includes("referenceNumber")) {
        console.error(
          "Request reference collision; the reference counter may be out of sync.",
          error,
        );
        throw new Error(
          "Could not allocate a request reference. Please contact the registrar.",
        );
      }

      throw error;
    }

    throw error;
  }
}

interface CancellationCandidate {
  status: string;
  payment: { status: string } | null;
  appointment: { status: string } | null;
}

function cancellationInput(request: CancellationCandidate) {
  return {
    requestStatus: request.status,
    paymentStatus: request.payment?.status ?? null,
    appointmentStatus: request.appointment?.status ?? null,
  };
}

export async function cancelRequest(requestId: string, revision = 0) {
  const session = await requireStudent();
  if (typeof requestId !== "string" || !requestId)
    throw new Error("Invalid request.");

  const request = await prisma.documentRequest.findFirst({
    where: { id: requestId, userId: session.user.id },
    include: {
      payment: {
        select: {
          id: true,
          status: true,
          providerCheckoutId: true,
          currentAttemptId: true,
          updatedAt: true,
        },
      },
      appointment: { select: { status: true } },
    },
  });

  if (!request) {
    throw new Error("Request not found");
  }

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (!profile) {
    throw new Error("Student profile not found");
  }

  if (!canCancelRequest(cancellationInput(request))) {
    throw new Error("This request can no longer be cancelled.");
  }

  if (request.revision !== revision)
    throw new Error("Refresh this request before cancelling.");

  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "studentProfile" WHERE "userId"=${session.user.id} FOR NO KEY UPDATE`;
    if (request.payment) await lockPayment(tx, request.payment.id);
    else
      await tx.$queryRaw`SELECT id FROM "documentRequest" WHERE id=${requestId} FOR UPDATE`;
    const current = await tx.documentRequest.findFirst({
      where: { id: requestId, userId: session.user.id },
      include: {
        payment: { include: { currentAttempt: true } },
        appointment: { select: { status: true } },
      },
    });

    if (!current) {
      throw new Error("Request not found");
    }

    if (
      current.revision !== revision ||
      current.status !== request.status ||
      current.payment?.id !== request.payment?.id ||
      current.payment?.status !== request.payment?.status ||
      current.payment?.currentAttemptId !== request.payment?.currentAttemptId ||
      current.payment?.updatedAt?.getTime() !==
        request.payment?.updatedAt?.getTime() ||
      (current.payment &&
        !["NONE", "INACTIVE"].includes(checkoutState(current.payment))) ||
      !canCancelRequest(cancellationInput(current))
    ) {
      throw new Error("This request can no longer be cancelled.");
    }

    const cancelledRequest = await tx.documentRequest.updateMany({
      where: {
        id: current.id,
        status: { notIn: ["Completed", "Rejected", "Cancelled"] },
      },
      data: { status: "Cancelled" },
    });

    if (cancelledRequest.count === 0) {
      throw new Error("This request can no longer be cancelled.");
    }

    if (current.payment && canCancelPayment(current.payment.status)) {
      const cancelledPayment = await tx.payment.updateMany({
        where: {
          id: current.payment.id,
          status: { in: ["Pending", "Failed"] },
        },
        data: { status: "Cancelled", failureReason: null },
      });

      if (cancelledPayment.count === 0) {
        throw new Error("This request can no longer be cancelled.");
      }

      await recordPaymentEvent(tx, {
        paymentId: current.payment.id,
        type: "CANCELLED",
        fromStatus: current.payment.status,
        toStatus: "Cancelled",
        amount: current.payment.amount,
        actor: {
          type: "Student",
          userId: session.user.id,
          name: session.user.name ?? session.user.email,
        },
        source: "student_flow",
        message: "Cancelled by student",
      });
    }

    await tx.notification.create({
      data: {
        studentProfileId: profile.id,
        title: "Request Cancelled",
        message: `Your request ${current.referenceNumber} has been cancelled.`,
        type: "CANCELLED",
        relatedEntityType: "document_request",
        relatedEntityId: current.id,
      },
    });
  });

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/requests");
  revalidatePath("/dashboard/transactions");

  return { success: true as const };
}
