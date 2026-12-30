"use server";

import { Prisma } from "@/generated/prisma/client";
import prisma from "@/lib/prisma";
import { cancellationActor, cancellationData } from "@/lib/appointment-cancellation";
import { requireStudent } from "@/lib/auth-guards";
import {
  APPOINTMENT_MAX_DAYS,
  availablePickupSlots,
  canBookAppointment,
  formatDateOnly,
  isWithinBookingWindow,
  parseDateOnly,
} from "@/lib/appointment-rules";
import { sendDocumentRequestStatusEmail, sendStudentNotificationEmail } from "@/lib/email";
import { resolveRecipientEmail } from "@/lib/recipient-email";
import { summarizeDocuments } from "@/lib/request-documents";

const staffFields = { notes: true, cancellationHistorySince: true } as const;

export async function getMyAppointments() {
  let session;
  try {
    session = await requireStudent();
  } catch {
    return [];
  }

  const appointments = await prisma.appointment.findMany({
    omit: staffFields,
    where: {
      documentRequest: {
        userId: session.user.id,
      },
    },
    include: {
      documentRequest: {
        select: {
          referenceNumber: true,
          items: { select: { documentType: { select: { name: true } } } },
        },
      },
    },
    orderBy: [{ date: "desc" }, { timeSlot: "asc" }],
  });

  return appointments;
}

async function lockOpenDate(tx: Prisma.TransactionClient, date: string, slot: string) {
  // Allow other bookings, but block a registrar's date update until commit.
  const [open] = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "appointmentDate"
    WHERE date = ${date}::date AND "isOpen" FOR SHARE`;
  if (!open) throw new Error("That date is not open for pickup");
  if (!availablePickupSlots(date).includes(slot)) {
    throw new Error("That pickup session has ended. Choose another session.");
  }
}

export async function createAppointment(
  documentRequestId: string,
  date: string,
  timeSlot: string,
) {
  const session = await requireStudent();

  const request = await prisma.documentRequest.findFirst({
    where: { id: documentRequestId, userId: session.user.id },
    include: {
      items: { select: { documentType: { select: { name: true } } } },
      payment: { select: { status: true, channel: true, reviewRequired: true } },
    },
  });

  if (!request) throw new Error("Invalid request");

  const existing = await prisma.appointment.findUnique({
    where: { documentRequestId },
    select: { id: true, status: true },
  });

  if (existing?.status === "Scheduled") {
    throw new Error("This request already has an appointment");
  }

  if (existing && ["Completed"].includes(existing.status)) {
    throw new Error("This request can no longer be rebooked");
  }

  if (
    request.payment?.reviewRequired || !canBookAppointment({
      requestStatus: request.status,
      paymentStatus: request.payment?.status ?? null,
      paymentChannel: request.payment?.channel ?? null,
      existingAppointmentStatus: existing?.status ?? null,
    })
  ) {
    throw new Error("Complete payment before booking an appointment");
  }

  if (!["AM", "PM"].includes(timeSlot)) {
    throw new Error("Time slot must be AM or PM");
  }

  const appointmentDate = parseDateOnly(date);

  if (!isWithinBookingWindow(appointmentDate)) {
    throw new Error(
      `Date must be between today and ${APPOINTMENT_MAX_DAYS} days from today`,
    );
  }

  const documentSummary = summarizeDocuments(
    request.items.map((item) => item.documentType.name),
  );

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (!profile) throw new Error("Student profile not found");

  const dateLabel = formatDateOnly(appointmentDate, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  try {
    const { appointment, requestStatus } = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "documentRequest" WHERE id=${documentRequestId} FOR UPDATE`;
      const current = await tx.documentRequest.findUnique({
        where: { id: documentRequestId, userId: session.user.id },
        select: {
          revision: true,
          status: true,
          payment: { select: { status: true, channel: true, reviewRequired: true } },
          appointment: { select: { id: true, status: true } },
        },
      });
      if (
        !current ||
        current.revision !== request.revision ||
        current.payment?.reviewRequired ||
        current.appointment?.id !== existing?.id ||
        current.appointment?.status !== existing?.status ||
        !canBookAppointment({
          requestStatus: current.status,
          paymentStatus: current.payment?.status ?? null,
          paymentChannel: current.payment?.channel ?? null,
          existingAppointmentStatus: current.appointment?.status ?? null,
        })
      )
        throw new Error("Refresh this request before booking.");
      await lockOpenDate(tx, date, timeSlot);
      const booked = existing
        ? await tx.appointment.update({
            omit: staffFields,
            where: { id: existing.id, status: existing.status },
            data: {
              date: appointmentDate,
              timeSlot,
              status: "Scheduled",
              notes: null,
            },
          })
        : await tx.appointment.create({
            omit: staffFields,
            data: { documentRequestId, date: appointmentDate, timeSlot },
          });

      await tx.documentRequest.update({
        where: { id: documentRequestId },
        data: { appointmentId: booked.id },
      });

      await tx.notification.create({
        data: {
          studentProfileId: profile.id,
          title: "Appointment Confirmed",
          message: `Your appointment for ${documentSummary} on ${dateLabel} (${
            timeSlot === "AM"
              ? "AM Session (8:00 - 12:00)"
              : "PM Session (1:00 - 5:00)"
          }) has been scheduled.`,
          type: "APPOINTMENT_SCHEDULED",
          relatedEntityType: "appointment",
          relatedEntityId: booked.id,
        },
      });

      return { appointment: booked, requestStatus: current.status };
    });

    const to = resolveRecipientEmail(session.user);
    if (!to) return appointment;
    if (requestStatus === "Ready") {
      if (appointment.status === "Scheduled") {
        await emailPickup(to, session.user.name, request, appointment, "booked");
      }
      return appointment;
    }

    await sendStudentNotificationEmail({
      to,
      studentName: session.user.name ?? "Student",
      subject: `Your pickup is booked — ${documentSummary}`,
      title: "Pickup booked",
      message: `Your pickup appointment is ${existing ? "rescheduled" : "booked"} for ${dateLabel}. Check that your request is marked Ready in Transactions before you travel. If it is still being prepared on your pickup date, contact the registrar.`,
      tone: "success",
      badgeText: "Scheduled",
      details: [
        { label: "Reference", value: request.referenceNumber },
        { label: "Documents", value: documentSummary },
        {
          label: "Session",
          value:
            timeSlot === "AM"
              ? "AM Session (8:00 - 12:00)"
              : "PM Session (1:00 - 5:00)",
        },
      ],
      actionLabel: "Track requests",
      actionPath: "/dashboard/transactions",
    });

    return appointment;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new Error("This request already has an appointment");
    }
    throw error;
  }
}

export async function cancelAppointment(appointmentId: string, expectedUpdatedAt: string) {
  const session = await requireStudent();

  const appointment = await prisma.appointment.findFirst({
    where: {
      id: appointmentId,
      status: "Scheduled",
      documentRequest: {
        userId: session.user.id,
      },
    },
    include: {
      documentRequest: {
        select: {
          referenceNumber: true,
          items: { select: { documentType: { select: { name: true } } } },
        },
      },
    },
  });

  if (!appointment)
    throw new Error("Appointment not found or cannot be cancelled");

  // Rebooking reuses the same id. A confirmation from an older tab must not
  // release a replacement pickup, even if it has the same date and session.
  if (appointment.updatedAt.toISOString() !== expectedUpdatedAt)
    throw new Error("This pickup changed. Refresh your requests and try again.");

  const actor = await cancellationActor(session);
  const profile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (!profile) throw new Error("Student profile not found");

  const documentSummary = summarizeDocuments(
    appointment.documentRequest.items.map((item) => item.documentType.name),
  );

  const [, updatedAppointment] = await prisma.$transaction([
    prisma.documentRequest.update({
      where: { id: appointment.documentRequestId, userId: session.user.id },
      data: { appointmentId: null },
    }),
    prisma.appointment.update({
      omit: staffFields,
      where: {
        id: appointmentId,
        status: "Scheduled",
        updatedAt: appointment.updatedAt,
      },
      data: { status: "Cancelled" },
      include: {
        documentRequest: {
          select: {
            referenceNumber: true,
            items: { select: { documentType: { select: { name: true } } } },
          },
        },
      },
    }),
    prisma.appointmentCancellation.create({
      data: cancellationData(appointment, actor, "STUDENT"),
    }),
    prisma.notification.create({
      data: {
        studentProfileId: profile.id,
        title: "Appointment Cancelled",
        message: `Your appointment for ${documentSummary} on ${formatDateOnly(appointment.date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })} has been cancelled.`,
        type: "APPOINTMENT_CANCELLED",
        relatedEntityType: "appointment",
        relatedEntityId: appointment.id,
      },
    }),
  ]);

  return updatedAppointment;
}

async function emailPickup(
  to: string,
  name: string | null | undefined,
  request: {
    referenceNumber: string;
    items: { documentType: { name: string } }[];
  },
  appointment: { documentRequestId: string; date: Date; timeSlot: string },
  event: "booked" | "rescheduled",
) {
  try {
    await sendDocumentRequestStatusEmail({
      to,
      studentName: name ?? "Student",
      requestId: appointment.documentRequestId,
      referenceNumber: request.referenceNumber,
      documentNames: request.items.map((item) => item.documentType.name),
      status: "Ready",
      appointment: { date: appointment.date, timeSlot: appointment.timeSlot, event },
    });
  } catch {
    console.error("[email] Could not send pickup confirmation after booking.");
  }
}

export async function rescheduleAppointment(
  appointmentId: string,
  date: string,
  timeSlot: string,
  expectedUpdatedAt: string,
) {
  const session = await requireStudent();

  const appointment = await prisma.appointment.findFirst({
    where: {
      id: appointmentId,
      status: "Scheduled",
      documentRequest: {
        userId: session.user.id,
      },
    },
    include: {
      documentRequest: {
        select: {
          id: true,
          referenceNumber: true,
          items: { select: { documentType: { select: { name: true } } } },
        },
      },
    },
  });

  const conflict = { error: "This pickup changed. Refresh your requests and try again." };
  if (!appointment || appointment.updatedAt.toISOString() !== expectedUpdatedAt)
    return conflict;

  if (!["AM", "PM"].includes(timeSlot)) {
    throw new Error("Time slot must be AM or PM");
  }

  const newDate = parseDateOnly(date);

  if (!isWithinBookingWindow(newDate)) {
    throw new Error(
      `Date must be between today and ${APPOINTMENT_MAX_DAYS} days from today`,
    );
  }

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (!profile) throw new Error("Student profile not found");

  const formattedDate = formatDateOnly(newDate, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const timeSlotLabel =
    timeSlot === "AM"
      ? "AM Session (8:00 - 12:00)"
      : "PM Session (1:00 - 5:00)";

  const documentSummary = summarizeDocuments(
    appointment.documentRequest.items.map((item) => item.documentType.name),
  );

  const saved = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "documentRequest" WHERE id=${appointment.documentRequestId} FOR UPDATE`;
    await lockOpenDate(tx, date, timeSlot);
    const updated = await tx.appointment.update({
      omit: staffFields,
      where: {
        id: appointmentId,
        status: "Scheduled",
        updatedAt: appointment.updatedAt,
      },
      data: { date: newDate, timeSlot },
      include: {
        documentRequest: {
          select: {
            status: true,
            referenceNumber: true,
            items: { select: { documentType: { select: { name: true } } } },
          },
        },
      },
    });
    await tx.notification.create({
      data: {
        studentProfileId: profile.id,
        title: "Appointment Rescheduled",
        message: `Your appointment for ${documentSummary} has been rescheduled to ${formattedDate} (${timeSlotLabel}).`,
        type: "APPOINTMENT_RESCHEDULED",
        relatedEntityType: "appointment",
        relatedEntityId: appointment.id,
      },
    });
    return updated;
  }).catch((error: unknown) => {
    // Another tab can replace the pickup while we wait for the request lock.
    if (error && typeof error === "object" && "code" in error && error.code === "P2025")
      return null;
    throw error;
  });
  if (!saved) return conflict;
  const { status, ...documentRequest } = saved.documentRequest;
  const to = resolveRecipientEmail(session.user);
  if (to && status === "Ready" && saved.status === "Scheduled") {
    await emailPickup(to, session.user.name, documentRequest, saved, "rescheduled");
  }
  return { ...saved, documentRequest };
}
