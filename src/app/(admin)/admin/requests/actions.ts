"use server";

import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import prisma from "@/lib/prisma";
import {
  cancellationActor,
  cancellationData,
  effectiveUserSnapshot,
} from "@/lib/appointment-cancellation";
import {
  containsText,
  manilaDay,
  pageWindow,
  queuePage,
  queueQuery,
} from "../queue-query";
import { requireAdmin } from "@/lib/auth-guards";
import { requireAdminForRender } from "../admin-render";
import {
  canCancelPayment,
  canCompleteRequest,
  canRejectRequest,
} from "@/lib/payment-rules";
import { recordPaymentEvent } from "@/lib/payment-events";
import { sendDocumentRequestStatusEmail } from "@/lib/email";
import { resolveRecipientEmail } from "@/lib/recipient-email";
import { summarizeDocuments } from "@/lib/request-documents";
import { parseClaimReference } from "@/lib/request-reference";
import { requestNextAction } from "./request-workflow";
import { checkoutReview } from "../work-queue-filters";
import { canReleaseCheckout } from "@/lib/checkout-recovery";

const STALE_REQUEST = "The request, pickup or payment changed. Refresh and review the record.";
const pickupVersion = z.object({ id: z.string().min(1), updatedAt: z.iso.datetime() });

const recordRelations = {
  user: {
    select: {
      email: true,
      studentProfile: {
        select: {
          id: true,
          fullName: true,
          studentNumber: true,
          course: true,
          yearLevel: true,
        },
      },
    },
  },
  items: {
    select: {
      unitPrice: true,
      documentType: { select: { name: true } },
    },
  },
  appointment: {
    select: {
      id: true,
      updatedAt: true,
      date: true,
      timeSlot: true,
      status: true,
      cancellationHistorySince: true,
      cancellations: {
        select: {
          id: true,
          date: true,
          timeSlot: true,
            source: true,
            closureEmail: true,
          reason: true,
          actorRole: true,
          actorName: true,
          cancelledAt: true,
        },
        orderBy: [{ cancelledAt: "desc" }, { id: "desc" }],
      },
    },
  },
} satisfies Prisma.DocumentRequestInclude;

export async function findClaimRequest(value: string) {
  await requireAdmin();
  const referenceNumber = parseClaimReference(value);
  if (!referenceNumber) return null;
  return prisma.documentRequest.findUnique({ where: { referenceNumber }, select: { id: true } });
}

export async function getAdminRequestRecord(requestId: string) {
  await requireAdmin();
  const record = await prisma.documentRequest.findUnique({
    where: { id: requestId },
    include: {
      ...recordRelations,
      payment: {
        include: {
          currentAttempt: { select: {
            id: true, state: true, providerSessionId: true, amount: true, revision: true, updatedAt: true,
          } },
          events: {
            select: {
              id: true,
              type: true,
              fromStatus: true,
              toStatus: true,
              actorName: true,
              actorType: true,
              createdAt: true,
              message: true,
            },
            orderBy: { createdAt: "desc" },
          },
        },
      },
    },
  });
  if (!record) return null;
  const { payment } = record;
  return {
    ...record,
    payment: payment && {
      ...payment,
      canRelease: canReleaseCheckout(payment, record, Date.now()),
    },
  };
}

const requestQuery = queueQuery.extend({
  view: z.enum(["all", "review", "exceptions", "history"]),
  method: z.enum(["", "Cash", "Online"]),
});

export async function getRequestPage(input: z.input<typeof requestQuery>) {
  await requireAdminForRender();
  const { view, method, status, date, sort, page, search } =
    requestQuery.parse(input);
  const paymentView = view !== "all";
  const direction = sort === "oldest" ? "asc" : "desc";
  const text = containsText(search);
  const createdAt = date ? manilaDay(date) : undefined;
  const filters = view === "exceptions"
    ? { AND: [checkoutReview, { payment: { is: { createdAt } } }] }
    : paymentView
    ? {
        payment: {
          is: {
            status: view === "review" ? "Pending" : status || undefined,
            method: method === "Online" ? { in: ["Online", "GCash"] } : method || undefined,
            createdAt,
          },
        },
      }
    : { status: status || undefined, createdAt };
  const requests = await prisma.documentRequest.findMany({
    ...pageWindow(page),
    where: {
      ...filters,
      OR: search
        ? [
            { referenceNumber: text },
            { payment: { referenceNumber: text } },
            { user: { email: text } },
            { user: { studentProfile: { fullName: text } } },
            { user: { studentProfile: { studentNumber: text } } },
          ]
        : undefined,
    },
    select: {
      id: true,
      referenceNumber: true,
      totalPrice: true,
      status: true,
      createdAt: true,
      user: {
        select: {
          email: true,
          studentProfile: { select: { fullName: true, studentNumber: true } },
        },
      },
      items: { select: { documentType: { select: { name: true } } } },
      payment: {
        select: {
          method: true,
          reviewRequired: true,
          currentAttempt: { select: { state: true } },
          referenceNumber: true,
          amount: true,
          status: true,
          createdAt: true,
        },
      },
    },
    orderBy: [
      paymentView
        ? { payment: { createdAt: direction } }
        : { createdAt: direction },
      { id: direction },
    ],
  });

  return queuePage(requests);
}

// Keep ledger totals independent of page, search, and filter changes.
export async function getPaymentSummary() {
  await requireAdminForRender();
  const groups = await prisma.payment.groupBy({
    by: ["status", "method"],
    _sum: { amount: true },
    _count: true,
  });
  const totals = { collected: 0, outstanding: 0, pending: 0 };
  const methods = new Set<string>();
  for (const group of groups) {
    const amount = group._sum.amount ?? 0;
    if (group.method) methods.add(group.method);
    if (group.status === "Paid") totals.collected += amount;
    if (group.status === "Pending") totals.pending += group._count;
    if (group.status === "Pending" || group.status === "Failed")
      totals.outstanding += amount;
  }
  return { totals, methods: [...methods].sort() };
}

async function notifyAfterUpdate(
  input: Parameters<typeof sendDocumentRequestStatusEmail>[0] | null,
) {
  if (!input) return { success: true, emailSent: false, emailOutcome: "skipped" } as const;
  try {
    const result = await sendDocumentRequestStatusEmail(input);
    return {
      success: true,
      emailSent: result.sent,
      emailOutcome: result.sent ? "accepted" : result.failure,
    } as const;
  } catch {
    // The transaction already committed. Never invite a second status change.
    console.error("[requests] Could not confirm status email after saving the request.");
    return { success: true, emailSent: false, emailOutcome: "unconfirmed" } as const;
  }
}

export async function updateRequestStatus(
  requestId: string,
  status: string,
  displayedRevision: number,
  expectedPickup?: z.infer<typeof pickupVersion> | null,
) {
  await requireAdmin();

  const request = await prisma.documentRequest.findUnique({
    where: { id: requestId },
    include: {
      payment: { select: { status: true } },
      user: {
        select: {
          email: true,
          emailVerified: true,
          name: true,
          studentProfile: {
            select: { id: true, fullName: true },
          },
        },
      },
      items: { select: { documentType: { select: { name: true } } } },
    },
  });

  if (!request) throw new Error("Request not found");
  if (request.revision !== displayedRevision) throw new Error(STALE_REQUEST);

  if (request.status === status) {
    return { success: true, emailSent: false, emailOutcome: "unchanged" } as const;
  }

  const action = requestNextAction(request.status);
  if (!action || action.nextStatus !== status) {
    throw new Error("Invalid request transition. Refresh and try again.");
  }

  if (status === "Completed" && !canCompleteRequest(request.payment?.status)) {
    throw new Error("Mark the payment as paid before completing this request.");
  }
  // Only explicit null means staff reviewed a request without a scheduled pickup.
  if (status === "Completed" && !pickupVersion.nullable().safeParse(expectedPickup).success) {
    throw new Error(STALE_REQUEST);
  }

  const studentProfileId = request.user.studentProfile?.id;
  if (!studentProfileId) throw new Error("Student profile not found");

  const documentSummary = summarizeDocuments(
    request.items.map((item) => item.documentType.name),
  );

  const notificationData = {
    Processing: {
      title: "Request Being Processed",
      message: `Your request for ${documentSummary} is now being processed.`,
    },
    Ready: {
      title: "Ready for Pickup",
      message: `Your ${documentSummary} request is ready for pickup.`,
    },
    Completed: {
      title: "Request Completed",
      message: `Your ${documentSummary} request has been marked as completed.`,
    },
  };

  const pickup = await prisma.$transaction(async (tx) => {
    // Re-read the payment predicate after any in-flight review has committed.
    if (status === "Completed") {
      await tx.$queryRaw`SELECT id FROM "documentRequest" WHERE id=${request.id} FOR UPDATE`;
    }
    const updated = await tx.documentRequest.updateMany({
      where: {
        id: request.id,
        revision: displayedRevision,
        status: request.status,
        ...(status === "Completed" && { payment: { is: { status: "Paid", reviewRequired: false } } }),
        ...(status === "Completed" && expectedPickup === null && {
          appointment: { isNot: { status: "Scheduled" } },
        }),
      },
      data: { status },
    });
    if (updated.count !== 1) throw new Error(STALE_REQUEST);

    if (status === "Completed" && expectedPickup) {
      // A changed pickup rolls back the request update before any notice is created.
      const pickups = await tx.appointment.updateMany({
        where: {
          documentRequestId: requestId,
          status: "Scheduled",
          id: expectedPickup.id,
          updatedAt: new Date(expectedPickup.updatedAt),
        },
        data: { status: "Completed" },
      });
      if (pickups.count !== 1) throw new Error(STALE_REQUEST);
    }

    await tx.notification.create({
      data: {
        studentProfileId,
        ...notificationData[action.nextStatus],
        type: status.toUpperCase(),
        relatedEntityType: "document_request",
        relatedEntityId: requestId,
      },
    });
    // Read the schedule while the status update holds the request lock.
    if (status !== "Ready") return null;
    return tx.appointment.findUnique({
      where: { documentRequestId: requestId },
      select: { date: true, timeSlot: true, status: true },
    });
  });

  const to = resolveRecipientEmail(request.user);
  return notifyAfterUpdate(
    to
      ? {
          to,
          studentName:
            request.user.studentProfile?.fullName ??
            request.user.name ??
            "Student",
          requestId,
          documentNames: request.items.map((item) => item.documentType.name),
          referenceNumber: request.referenceNumber,
          status,
          appointment:
            pickup?.status === "Scheduled"
              ? { date: pickup.date, timeSlot: pickup.timeSlot }
              : null,
        }
      : null,
  );
}

export async function rejectRequest(
  requestId: string,
  reason: string,
  displayedRevision: number,
  displayedStatus: string,
) {
  const session = await requireAdmin();
  const blocked = (error: string) => ({ success: false, error } as const);
  const trimmedReason = typeof reason === "string" ? reason.trim() : "";
  if (!trimmedReason) {
    return blocked("Rejection reason is required.");
  }

  const request = await prisma.documentRequest.findUnique({
    where: { id: requestId },
    include: {
      payment: {
        select: {
          id: true,
          status: true,
          currentAttemptId: true,
          updatedAt: true,
        },
      },
      user: {
        select: {
          email: true,
          emailVerified: true,
          name: true,
          studentProfile: {
            select: { id: true, fullName: true },
          },
        },
      },
      items: { select: { documentType: { select: { name: true } } } },
    },
  });

  if (!request || request.revision !== displayedRevision || request.status !== displayedStatus) {
    return blocked(STALE_REQUEST);
  }

  if (!requestNextAction(request.status)) {
    return blocked("This request cannot be rejected in its current status.");
  }
  if (!canRejectRequest(request.payment?.status)) {
    return blocked("This request has been paid and cannot be rejected.");
  }

  const studentProfileId = request.user.studentProfile?.id;
  if (!studentProfileId) throw new Error("Student profile not found");

  const documentSummary = summarizeDocuments(
    request.items.map((item) => item.documentType.name),
  );

  const actor = await cancellationActor(session);
  // Only translate our conflict after Prisma rolls back the request update.
  const stale = new Error(STALE_REQUEST);
  const conflict = await prisma.$transaction(async (tx) => {
    const rejected = await tx.documentRequest.updateMany({
      where: {
        id: request.id,
        revision: displayedRevision,
        status: displayedStatus,
        payment: {
          is: request.payment
            ? { id: request.payment.id, status: request.payment.status }
            : null,
        },
      },
      data: { status: "Rejected", declineReason: trimmedReason },
    });
    if (rejected.count !== 1) throw stale;

    if (request.payment) {
      const currentPayment = await tx.payment.findUnique({
        where: { id: request.payment.id },
        select: {
          status: true,
          amount: true,
          updatedAt: true,
          reviewRequired: true,
          currentAttemptId: true,
          currentAttempt: { select: { state: true } },
          providerCheckoutId: true,
        },
      });

      if (!currentPayment) throw stale;
      if (
        currentPayment.reviewRequired ||
        currentPayment.status !== request.payment.status ||
        currentPayment.currentAttemptId !== request.payment.currentAttemptId ||
        currentPayment.updatedAt?.getTime() !==
          request.payment.updatedAt?.getTime() ||
        ((currentPayment.currentAttempt ||
          currentPayment.currentAttemptId ||
          currentPayment.providerCheckoutId) &&
          currentPayment.currentAttempt?.state !== "INACTIVE")
      )
        throw stale;
      if (!canRejectRequest(currentPayment.status)) {
        throw stale;
      }

      if (canCancelPayment(currentPayment.status)) {
        const cancelled = await tx.payment.updateMany({
          where: {
            id: request.payment.id,
            status: currentPayment.status,
          },
          data: { status: "Cancelled" },
        });

        if (cancelled.count !== 1) throw stale;
        await recordPaymentEvent(tx, {
          paymentId: request.payment.id,
          type: "CANCELLED",
          fromStatus: currentPayment.status,
          toStatus: "Cancelled",
          amount: currentPayment.amount,
          actor: {
            type: "Admin",
            userId: actor.id,
            name: actor.name,
          },
          source: "admin",
          message: `Request rejected: ${trimmedReason}.`,
          metadata: { requestId, reason: trimmedReason, ...effectiveUserSnapshot(actor) },
        });
      }
    }

    await tx.notification.create({
      data: {
        studentProfileId,
        title: "Request Rejected",
        message: `Your request for ${documentSummary} was rejected. Reason: ${trimmedReason}`,
        type: "REJECTED",
        relatedEntityType: "document_request",
        relatedEntityId: requestId,
      },
    });

    const scheduled = await tx.appointment.findUnique({
      where: { documentRequestId: requestId },
      select: { id: true, status: true },
    });

    if (scheduled?.status === "Scheduled") {
      const cancelled = await tx.appointment.update({
        where: { id: scheduled.id, status: "Scheduled" },
        data: { status: "Cancelled", notes: `Cancelled: request rejected` },
      });
      await tx.appointmentCancellation.create({
        data: cancellationData(cancelled, actor, "REQUEST_REJECTION", trimmedReason),
      });

      await tx.documentRequest.update({
        where: { id: requestId },
        data: { appointmentId: null },
      });

      await tx.notification.create({
        data: {
          studentProfileId,
          title: "Appointment Cancelled",
          message: `Your appointment for ${documentSummary} was cancelled because the request was rejected.`,
          type: "APPOINTMENT_CANCELLED",
          relatedEntityType: "appointment",
          relatedEntityId: scheduled.id,
        },
      });
    }
  }).catch((error: unknown) => {
    if (error !== stale) throw error;
    return blocked(STALE_REQUEST);
  });
  if (conflict) return conflict;

  const to = resolveRecipientEmail(request.user);
  return notifyAfterUpdate(
    to
      ? {
          to,
          studentName:
            request.user.studentProfile?.fullName ??
            request.user.name ??
            "Student",
          requestId,
          documentNames: request.items.map((item) => item.documentType.name),
          referenceNumber: request.referenceNumber,
          status: "Rejected",
          declineReason: trimmedReason,
        }
      : null,
  );
}
