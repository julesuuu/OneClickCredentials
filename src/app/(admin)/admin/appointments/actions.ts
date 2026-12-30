"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { containsText, pageWindow, queuePage, queueQuery } from "../queue-query";
import prisma from "@/lib/prisma";
import { cancellationActor, cancellationData } from "@/lib/appointment-cancellation";
import { requireAdmin } from "@/lib/auth-guards";
import {
  earliestBookableDate,
  formatDateKey,
  formatDateOnly,
  latestBookableDate,
  manilaToday,
  parseDateOnly,
  startOfUtcDay,
} from "@/lib/appointment-rules";
import { scheduleClosureEmails, scheduleNotificationEmail } from "../notification-email";
import { changeDate, type ClosureDecision } from "./close-date";
import { resolveRecipientEmail } from "@/lib/recipient-email";
import { summarizeDocuments } from "@/lib/request-documents";
import { pickupReviewFilter, pickupSlots } from "../work-queue-filters";
import { updateRequestStatus } from "../requests/actions";

export interface AppointmentWithRelations {
  id: string;
  date: Date;
  timeSlot: string;
  status: string;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  documentRequest: {
    id: string;
    status: string;
    payment: { status: string; reviewRequired: boolean } | null;
    referenceNumber: string;
    items: { documentType: { name: string } }[];
    user: {
      email: string;
      studentProfile: {
        id: string;
        fullName: string;
        studentNumber: string;
        course: string;
        yearLevel: string;
      } | null;
    };
  };
}

const appointmentRelations = {
  documentRequest: {
    select: {
      id: true,
      status: true,
      payment: { select: { status: true, reviewRequired: true } },
      referenceNumber: true,
      items: { select: { documentType: { select: { name: true } } } },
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
    },
  },
} as const;

export async function getAdminAppointment(id: string) {
  await requireAdmin();
  return prisma.appointment.findUnique({
    where: { id: z.string().min(1).max(128).parse(id) },
    include: appointmentRelations,
  });
}

const appointmentQuery = queueQuery.extend({
  review: z.boolean().default(false),
  slot: z.enum(["AM", "PM", "Other"]).optional(),
});

const workloadQuery = appointmentQuery.pick({ date: true, slot: true });

function sessionFilter(slot: z.infer<typeof workloadQuery>["slot"]) {
  return slot === "Other" ? { notIn: [...pickupSlots] } : slot;
}

export async function getPickupWorkload(input: z.input<typeof workloadQuery>) {
  await requireAdmin();
  const { date, slot } = workloadQuery.parse(input);
  const day = parseDateOnly(date);
  const where = { date: day, timeSlot: sessionFilter(slot) };
  const counts = prisma.appointment.groupBy({
    by: ["status"],
    where: { ...where, status: { in: ["Scheduled", "Completed"] } },
    _count: true,
  });
  const [bookings, cancellations, history] = await prisma.$transaction([
    counts,
    prisma.appointmentCancellation.count({ where }),
    // A legacy pickup may have moved to another day or session since rollout.
    prisma.appointment.aggregate({ _max: { cancellationHistorySince: true } }),
  ], { isolationLevel: "RepeatableRead" });
  const since = history._max.cancellationHistorySince;
  return {
    scheduled: bookings.find((row) => row.status === "Scheduled")?._count ?? 0,
    completed: bookings.find((row) => row.status === "Completed")?._count ?? 0,
    cancellations,
    // Before tracking, students could book up to 30 days ahead.
    incompleteHistory: !!since && day <= latestBookableDate(manilaToday(since)),
  };
}

export async function getAppointmentPage(input: z.input<typeof appointmentQuery>) {
  await requireAdmin();
  const { search, date, page, status, sort, review, slot } = appointmentQuery.parse(input);
  const text = containsText(search);
  const overdue = status === "Overdue";
  const appointments = await prisma.appointment.findMany({
    ...pageWindow(page),
    where: {
      AND: review ? [pickupReviewFilter(new Date())] : undefined,
      status: overdue ? "Scheduled" : status === "all" ? undefined : status,
      timeSlot: sessionFilter(slot),
      date: {
        equals: date ? parseDateOnly(date) : undefined,
        lt: overdue ? earliestBookableDate() : undefined,
      },
      documentRequest: search
        ? {
            OR: [
              { referenceNumber: text },
              { user: { studentProfile: { fullName: text } } },
              { user: { studentProfile: { studentNumber: text } } },
            ],
          }
        : undefined,
    },
    select: {
      id: true,
      status: true,
      date: true,
      timeSlot: true,
      documentRequest: {
        select: {
          referenceNumber: true,
          items: appointmentRelations.documentRequest.select.items,
          user: {
            select: {
              email: true,
              studentProfile: {
                select: { fullName: true, studentNumber: true },
              },
            },
          },
        },
      },
    },
    orderBy: [
      { date: sort === "earliest" ? "asc" : "desc" },
      { timeSlot: "asc" },
      { id: "asc" },
    ],
  });
  return queuePage(appointments);
}

type AppointmentTransitionStatus = "Completed" | "No-show" | "Cancelled";

interface UpdateAppointmentStatusOptions {
  expectedUpdatedAt: string;
  reason?: string;
}

export async function updateAppointmentStatus(
  id: string,
  status: AppointmentTransitionStatus,
  options: UpdateAppointmentStatusOptions,
) {
  const session = await requireAdmin();
  if (!["Completed", "No-show", "Cancelled"].includes(status)) {
    throw new Error("Invalid appointment status");
  }

  const appointment = await prisma.appointment.findUnique({
    where: { id },
    include: {
      documentRequest: {
        select: {
          revision: true,
          status: true,
          referenceNumber: true,
          items: { select: { documentType: { select: { name: true } } } },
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
        },
      },
    },
  });

  if (
    !appointment ||
    appointment.status !== "Scheduled" ||
    appointment.updatedAt.toISOString() !== options?.expectedUpdatedAt
  ) {
    return { success: false };
  }

  if (status === "Completed") {
    if (appointment.documentRequest.status === "Completed") {
      // Older releases could leave the appointment open. Close only that
      // record without sending the student a second completion message.
      const result = await prisma.appointment.updateMany({
        where: {
          id, status: "Scheduled", updatedAt: appointment.updatedAt,
          documentRequest: {
            status: "Completed", payment: { is: { status: "Paid", reviewRequired: false } },
          },
        },
        data: { status: "Completed" },
      });
      return { success: result.count === 1 };
    }
    return updateRequestStatus(
      appointment.documentRequestId,
      "Completed",
      appointment.documentRequest.revision,
      { id, updatedAt: options.expectedUpdatedAt },
    );
  }
  const today = earliestBookableDate();
  const appointmentDate = startOfUtcDay(appointment.date);
  if (status === "No-show" && appointmentDate >= today) {
    throw new Error("No-show can only be marked for past appointments");
  }

  const studentProfileId = appointment.documentRequest.user.studentProfile?.id;
  if (!studentProfileId) {
    throw new Error("Student profile not found");
  }

  const documentSummary = summarizeDocuments(
    appointment.documentRequest.items.map((item) => item.documentType.name),
  );
  const documentName = documentSummary;
  const dateLabel = formatDateOnly(appointment.date, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const actor = status === "Cancelled" ? await cancellationActor(session) : null;
  const reason = status === "Cancelled"
    ? z.string().trim().max(500).optional().parse(options.reason) || undefined
    : undefined;
  const notificationContent: Record<
    "No-show" | "Cancelled",
    { title: string; message: string; type: string }
  > = {
    "No-show": {
      title: "Missed Appointment",
      message: `You missed your appointment for ${documentName} on ${dateLabel}. Please rebook.`,
      type: "APPOINTMENT_NO_SHOW",
    },
    Cancelled: {
      title: "Appointment Cancelled",
      message: `Your appointment for ${documentName} on ${dateLabel} was cancelled by an administrator.${
        reason ? ` Reason: ${reason}` : ""
      }`,
      type: "APPOINTMENT_CANCELLED_BY_ADMIN",
    },
  };

  const content = notificationContent[status];

  const notesUpdate =
    status === "Cancelled"
      ? `Cancelled by admin: ${reason ?? ""}`.trim()
      : undefined;

  const changed = await prisma.$transaction(async (tx) => {
    if (actor) {
      // Match student and bulk cancellation lock order: request, then appointment.
      await tx.$queryRaw`
        SELECT id FROM "documentRequest" WHERE id = ${appointment.documentRequestId} FOR UPDATE`;
    }
    const result = await tx.appointment.updateMany({
      where: { id, status: "Scheduled", updatedAt: appointment.updatedAt },
      data: {
        status,
        ...(notesUpdate !== undefined ? { notes: notesUpdate } : {}),
      },
    });
    if (result.count === 0) return false;

    if (actor) {
      await tx.appointmentCancellation.create({
        data: cancellationData(appointment, actor, "REGISTRAR", reason),
      });
      await tx.documentRequest.update({
        where: { id: appointment.documentRequestId },
        data: { appointmentId: null },
      });
    }

    await tx.notification.create({
      data: {
        studentProfileId,
        title: content.title,
        message: content.message,
        type: content.type,
        relatedEntityType: "appointment",
        relatedEntityId: id,
      },
    });
    return true;
  });
  if (!changed) return { success: false };

  const recipientEmail = resolveRecipientEmail(appointment.documentRequest.user);
  const studentName =
    appointment.documentRequest.user.studentProfile?.fullName ??
    appointment.documentRequest.user.name ??
    "Student";

  if (recipientEmail) {
    const sessionLabel =
      appointment.timeSlot === "AM"
        ? "AM Session (8:00 - 12:00)"
        : "PM Session (1:00 - 5:00)";

    scheduleNotificationEmail({
      to: recipientEmail,
      studentName,
      subject: `${content.title}: ${documentName}`,
      title: content.title,
      message: content.message,
      tone: "danger",
      badgeText: status,
      details: [
        {
          label: "Reference",
          value: appointment.documentRequest.referenceNumber,
        },
        { label: "Documents", value: documentName },
        { label: "Date", value: dateLabel },
        { label: "Session", value: sessionLabel },
      ],
      reason,
      actionLabel: "View Appointments",
      actionPath: "/dashboard/transactions",
    });
  }

  return { success: true };
}

export async function getAppointmentDates(from: string, to: string) {
  await requireAdmin();

  const date = { gte: parseDateOnly(from), lte: parseDateOnly(to) };
  const [dates, booked] = await Promise.all([
    prisma.appointmentDate.findMany({
      where: { date },
      orderBy: { date: "asc" },
      select: { date: true, isOpen: true },
    }),
    prisma.appointment.groupBy({ by: ["date"], where: { date, status: "Scheduled" } }),
  ]);
  const pickups = new Set(booked.map((row) => formatDateKey(row.date)));

  return dates.map((row) => ({
    date: formatDateKey(row.date),
    isOpen: row.isOpen,
    hasPickups: pickups.has(formatDateKey(row.date)),
  }));
}

export async function setAppointmentDate(
  date: string,
  isOpen: boolean | "review",
  choice?: ClosureDecision,
) {
  const session = await requireAdmin();
  const target = parseDateOnly(z.string().parse(date));
  z.union([z.boolean(), z.literal("review")]).parse(isOpen);

  if (isOpen === true) {
    if (target < earliestBookableDate() || target > latestBookableDate()) {
      throw new Error("That date is outside the booking window.");
    }
  }
  const result = await changeDate(target, isOpen, await cancellationActor(session), choice);
  if (!result.success) return result;
  if (result.emails.length) scheduleClosureEmails(result.emails);

  revalidatePath("/admin/availability");
  revalidatePath("/admin/appointments");
  revalidatePath("/dashboard/transactions");

  return {
    success: true, cancelled: result.cancelled, isOpen: result.isOpen,
    hasPickups: result.hasPickups,
  } as const;
}
