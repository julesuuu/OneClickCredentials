import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getProfileCompletion, requireStudentForRender } from "../../student-render";
import {
  formatDateKey,
  todayKeyInManila,
  isPaymentStepComplete,
  isTerminalRequest,
} from "@/lib/appointment-rules";
import { summarizeDocuments } from "@/lib/request-documents";
import { checkoutState } from "@/lib/request-confirmation";
import {
  canCancelRequestWithCheckout,
  canEditDocuments,
  type CheckoutState,
} from "@/lib/request-rules";
import type {
  FlowStep,
  RequestFlowData,
} from "./flow-types";

export const getRequestFlow = cache(async function getRequestFlow(
  requestId: string,
): Promise<RequestFlowData | null> {
  const session = await requireStudentForRender();

  if (!(await getProfileCompletion(session.user.id))) redirect("/dashboard/onboarding");

  const request = await prisma.documentRequest.findFirst({
    where: { id: requestId, userId: session.user.id },
    select: {
      id: true,
      referenceNumber: true,
      revision: true,
      totalPrice: true,
      status: true,
      declineReason: true,
      createdAt: true,
      items: {
        select: {
          documentTypeId: true,
          unitPrice: true,
          documentType: { select: { name: true } },
        },
        orderBy: { documentType: { name: "asc" } },
      },
      payment: {
        select: {
          id: true, amount: true, status: true, channel: true, method: true,
          failureReason: true, paidAt: true, cashConfirmed: true, reviewRequired: true,
          currentAttemptId: true, providerCheckoutId: true,
          currentAttempt: { select: { state: true, providerSessionId: true } },
        },
      },
      appointment: {
        select: { id: true, date: true, timeSlot: true, status: true },
      },
    },
  });

  if (!request) return null;

  const { appointment } = request;

  const paymentStatus = request.payment?.status ?? null;
  const paymentChannel = request.payment?.channel ?? null;

  const paymentDone = !request.payment?.reviewRequired && isPaymentStepComplete({
    paymentStatus,
    paymentChannel,
  });
  const terminal = isTerminalRequest({
    requestStatus: request.status,
    paymentStatus,
  });
  const appointmentDone = appointment?.status === "Scheduled";

  const steps = {
    details: true,
    payment: paymentDone,
    appointment: appointmentDone,
  };

  const nextStep: FlowStep = terminal
    ? "details"
    : !paymentDone
      ? "payment"
      : "appointment";

  const checkout: CheckoutState = request.payment
    ? checkoutState(request.payment)
    : "NONE";
  const canEdit = canEditDocuments({
    requestStatus: request.status,
    paymentStatus: paymentStatus,
    appointmentStatus: appointment?.status ?? null,
    cashConfirmed: request.payment?.cashConfirmed ?? false,
    checkout,
  });
  const canCancel = canCancelRequestWithCheckout({
    requestStatus: request.status,
    paymentStatus,
    appointmentStatus: appointment?.status ?? null,
    checkout,
  });

  const documents = request.items.map((item) => ({
    documentTypeId: item.documentTypeId,
    name: item.documentType.name,
    unitPrice: item.unitPrice,
  }));

  return {
    request: {
      id: request.id,
      referenceNumber: request.referenceNumber,
      documents,
      documentSummary: summarizeDocuments(
        documents.map((document) => document.name),
      ),
      totalPrice: request.totalPrice,
      status: request.status,
      declineReason: request.status === "Rejected" ? request.declineReason : null,
      createdAt: todayKeyInManila(request.createdAt),
    },
    payment: request.payment
      ? {
          id: request.payment.id,
          currentAttemptId: request.payment.currentAttemptId,
          amount: request.payment.amount,
          status: request.payment.status,
          channel: request.payment.method === "Cash" && paymentStatus === "Paid"
            ? "CASH" : request.payment.channel,
          method: request.payment.method,
          failureReason: request.payment.failureReason,
          paidAt: request.payment.paidAt
            ? todayKeyInManila(request.payment.paidAt)
            : null,
        }
      : null,
    appointment: appointment
      ? {
          id: appointment.id,
          date: formatDateKey(appointment.date),
          timeSlot: appointment.timeSlot,
          status: appointment.status,
        }
      : null,
    steps,
    isTerminal: terminal,
    nextStep,
    revision: request.revision,
    canEdit,
    canCancel,
    checkout,
    canVerifyCheckout: !request.payment?.reviewRequired &&
      Boolean(request.payment?.currentAttempt?.providerSessionId),
    studentId: session.user.id,
  };
});
