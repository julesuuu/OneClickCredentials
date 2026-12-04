"use server";

import { Prisma } from "@/generated/prisma/client";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireStudent } from "@/lib/auth-guards";
import {
  APPOINTMENT_LEAD_DAYS,
  APPOINTMENT_MAX_DAYS,
  canBookAppointment,
  isWithinBookingWindow,
  parseDateOnly,
} from "@/lib/appointment-rules";
import { sendStudentNotificationEmail } from "@/lib/email";
import { summarizeDocuments } from "@/lib/request-documents";
import { headers } from "next/headers";

export async function getMyAppointments() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return [];

  const appointments = await prisma.appointment.findMany({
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

export async function getEligibleRequests() {
  const session = await requireStudent();

  const requests = await prisma.documentRequest.findMany({
    where: {
      userId: session.user.id,
      status: { notIn: ["Rejected", "Cancelled", "Completed"] },
      payment: { status: { in: ["Pending", "Paid"] } },
    },
    select: {
      id: true,
      createdAt: true,
      status: true,
      referenceNumber: true,
      items: { select: { documentType: { select: { name: true } } } },
      payment: { select: { status: true, channel: true } },
      appointment: { select: { status: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return requests.filter((request) =>
    canBookAppointment({
      requestStatus: request.status,
      paymentStatus: request.payment?.status ?? null,
      paymentChannel: request.payment?.channel ?? null,
      existingAppointmentStatus: request.appointment?.status ?? null,
    }),
  );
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
      payment: { select: { status: true, channel: true } },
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

  if (existing && ["Completed", "No-show"].includes(existing.status)) {
    throw new Error("This request can no longer be rebooked");
  }

  if (
    !canBookAppointment({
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
      `Date must be between ${APPOINTMENT_LEAD_DAYS} and ${APPOINTMENT_MAX_DAYS} days from today`,
    );
  }

  const openDate = await prisma.appointmentDate.findUnique({
    where: { date: appointmentDate },
    select: { isOpen: true },
  });

  if (!openDate?.isOpen) {
    throw new Error("That date is not open for pickup");
  }

  const documentSummary = summarizeDocuments(
    request.items.map((item) => item.documentType.name),
  );

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (!profile) throw new Error("Student profile not found");

  const dateLabel = appointmentDate.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  try {
    const appointment = await prisma.$transaction(async (tx) => {
      const booked = existing
        ? await tx.appointment.update({
            where: { id: existing.id },
            data: {
              date: appointmentDate,
              timeSlot,
              status: "Scheduled",
              notes: null,
            },
          })
        : await tx.appointment.create({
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

      return booked;
    });

    await sendStudentNotificationEmail({
      to: session.user.email,
      studentName: session.user.name ?? "Student",
      subject: `Your pickup is booked — ${documentSummary}`,
      title: "Pickup booked",
      message: existing
        ? `Your ${documentSummary} pickup has been rescheduled to ${dateLabel}.`
        : `Your ${documentSummary} will be ready for pickup on ${dateLabel}.`,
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
      actionLabel: "View appointments",
      actionPath: "/dashboard/appointments",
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

export async function cancelAppointment(appointmentId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Not authenticated");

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

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (!profile) throw new Error("Student profile not found");

  const documentSummary = summarizeDocuments(
    appointment.documentRequest.items.map((item) => item.documentType.name),
  );

  const [updatedAppointment] = await prisma.$transaction([
    prisma.appointment.update({
      where: { id: appointmentId },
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
    prisma.documentRequest.update({
      where: { id: appointment.documentRequestId },
      data: { appointmentId: null },
    }),
    prisma.notification.create({
      data: {
        studentProfileId: profile.id,
        title: "Appointment Cancelled",
        message: `Your appointment for ${documentSummary} on ${appointment.date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })} has been cancelled.`,
        type: "APPOINTMENT_CANCELLED",
        relatedEntityType: "appointment",
        relatedEntityId: appointment.id,
      },
    }),
  ]);

  return updatedAppointment;
}

export async function rescheduleAppointment(
  appointmentId: string,
  date: string,
  timeSlot: string,
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Not authenticated");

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

  if (!appointment)
    throw new Error("Appointment not found or cannot be rescheduled");

  if (!["AM", "PM"].includes(timeSlot)) {
    throw new Error("Time slot must be AM or PM");
  }

  const newDate = parseDateOnly(date);

  if (!isWithinBookingWindow(newDate)) {
    throw new Error(
      `Date must be between ${APPOINTMENT_LEAD_DAYS} and ${APPOINTMENT_MAX_DAYS} days from today`,
    );
  }

  const openDate = await prisma.appointmentDate.findUnique({
    where: { date: newDate },
    select: { isOpen: true },
  });

  if (!openDate?.isOpen) {
    throw new Error("That date is not open for pickup");
  }

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (!profile) throw new Error("Student profile not found");

  const formattedDate = newDate.toLocaleDateString("en-US", {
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

  const [updated] = await prisma.$transaction([
    prisma.appointment.update({
      where: { id: appointmentId },
      data: { date: newDate, timeSlot },
      include: {
        documentRequest: {
          select: {
            referenceNumber: true,
            items: { select: { documentType: { select: { name: true } } } },
          },
        },
      },
    }),
    prisma.notification.create({
      data: {
        studentProfileId: profile.id,
        title: "Appointment Rescheduled",
        message: `Your appointment for ${documentSummary} has been rescheduled to ${formattedDate} (${timeSlotLabel}).`,
        type: "APPOINTMENT_RESCHEDULED",
        relatedEntityType: "appointment",
        relatedEntityId: appointment.id,
      },
    }),
  ]);

  return updated;
}
