"use server";

import prisma from "@/lib/prisma";
import { requireStudentForRender } from "../student-render";
import { recordPaymentEvent } from "@/lib/payment-events";
import {
  checkoutState,
  ConfirmationValidationError,
  findConfirmation,
  saveConfirmation,
  type Confirmation,
  type ConfirmationRejection,
  type SavedDestination,
} from "@/lib/request-confirmation";
import { lockPayment } from "@/lib/payments";
import {
  IncompleteStudentProfileError,
  isAuthError,
  requireStudent,
} from "@/lib/auth-guards";
import {
  canCancelRequest,
  TERMINAL_REQUEST_STATUSES,
} from "@/lib/request-rules";
import { canCancelPayment } from "@/lib/payment-rules";
import { revalidatePath } from "next/cache";

export type { Confirmation } from "@/lib/request-confirmation";

export async function getMyDocumentRequests() {
  let session;
  try {
    session = await requireStudent();
  } catch {
    return [];
  }

  const requests = await prisma.documentRequest.findMany({
    where: { userId: session.user.id },
    omit: {
      submittedByStaffId: true,
      submittedByStaffName: true,
      submittedByStaffRole: true,
    },
    include: {
      items: {
        include: {
          documentType: {
            select: { name: true, description: true, price: true },
          },
        },
      },
      payment: true,
      appointment: { omit: { notes: true, cancellationHistorySince: true } },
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

export async function lookupConfirmation(
  input: Pick<Confirmation, "expectedStudentId" | "submitToken" | "edit">,
) {
  return findConfirmation(input);
}

export async function confirmRequest(
  input: Confirmation,
): Promise<
  | (SavedDestination & { checkoutUrl: string | null })
  | { review: Record<string, number> }
  | ConfirmationRejection
> {
  try {
    return await saveConfirmation(input);
  } catch (error) {
    if (error instanceof ConfirmationValidationError)
      return { rejected: error.reason };
    if (isAuthError(error) || error instanceof IncompleteStudentProfileError)
      return { rejected: "account" };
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
        status: "Pending",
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
