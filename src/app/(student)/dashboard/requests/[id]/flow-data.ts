import { format } from "date-fns";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth-guards";
import {
  formatDateKey,
  isPaymentStepComplete,
  isTerminalRequest,
} from "@/lib/appointment-rules";
import { summarizeDocuments } from "@/lib/request-documents";
import type { FlowStep, RequestFlowData } from "./flow-types";

export async function getRequestFlow(
  requestId: string,
): Promise<RequestFlowData | null> {
  const session = await requireStudent();

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { isProfileComplete: true },
  });
  if (!profile?.isProfileComplete) redirect("/dashboard/onboarding");

  const request = await prisma.documentRequest.findFirst({
    where: { id: requestId, userId: session.user.id },
    include: {
      items: {
        select: {
          documentTypeId: true,
          unitPrice: true,
          documentType: { select: { name: true } },
        },
        orderBy: { documentType: { name: "asc" } },
      },
      payment: true,
    },
  });

  if (!request) return null;

  const appointment = await prisma.appointment.findUnique({
    where: { documentRequestId: request.id },
    select: { id: true, date: true, timeSlot: true, status: true },
  });

  const paymentStatus = request.payment?.status ?? null;
  const paymentChannel = request.payment?.channel ?? null;

  const paymentDone = isPaymentStepComplete({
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
      createdAt: format(request.createdAt, "yyyy-MM-dd"),
    },
    payment: request.payment
      ? {
          id: request.payment.id,
          amount: request.payment.amount,
          status: request.payment.status,
          channel: request.payment.channel,
          method: request.payment.method,
          failureReason: request.payment.failureReason,
          paidAt: request.payment.paidAt
            ? format(request.payment.paidAt, "yyyy-MM-dd")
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
  };
}
