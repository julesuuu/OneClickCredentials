import { format } from "date-fns";
import prisma from "@/lib/prisma";
import { requireStudent } from "@/lib/auth-guards";
import {
  canBookAppointment,
  isPaymentStepComplete,
  isTerminalRequest,
} from "@/lib/appointment-rules";
import type { FlowStep, RequestFlowData } from "./flow-types";

export async function getRequestFlow(
  requestId: string,
): Promise<RequestFlowData | null> {
  const session = await requireStudent();

  const request = await prisma.documentRequest.findFirst({
    where: { id: requestId, userId: session.user.id },
    include: {
      documentType: { select: { name: true, price: true } },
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
  const appointmentBookable = canBookAppointment({
    requestStatus: request.status,
    paymentStatus,
    paymentChannel,
    existingAppointmentStatus: appointment?.status ?? null,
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
      : !appointmentDone && appointmentBookable
        ? "appointment"
        : "appointment";

  return {
    request: {
      id: request.id,
      quantity: request.quantity,
      totalPrice: request.totalPrice,
      notes: request.notes,
      status: request.status,
      createdAt: format(request.createdAt, "yyyy-MM-dd"),
      documentTypeName: request.documentType.name,
      unitPrice: request.documentType.price,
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
          date: format(appointment.date, "yyyy-MM-dd"),
          timeSlot: appointment.timeSlot,
          status: appointment.status,
        }
      : null,
    steps,
    isTerminal: terminal,
    nextStep,
  };
}
