import { createHash } from "node:crypto";
import { z } from "zod";
import { formatDateOnly } from "@/lib/appointment-rules";
import type { StudentNotificationEmailInput } from "@/lib/email";
import prisma from "@/lib/prisma";
import { resolveRecipientEmail } from "@/lib/recipient-email";

const version = z.string().length(64);
const decision = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("keep"), version }),
  z.object({
    mode: z.literal("cancel"),
    version,
    reason: z.string().trim().min(1).max(500),
  }),
]);

export type ClosureDecision = z.infer<typeof decision>;
export interface ClosureReview {
  success: false;
  count: number;
  students: number;
  version: string;
}

export async function closeDate(target: Date, input?: ClosureDecision) {
  const choice = decision.optional().parse(input);
  const label = formatDateOnly(target, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return prisma.$transaction(async (tx) => {
    if (choice?.mode === "cancel") {
      // Student booking and rescheduling lock requests before locking a date.
      await tx.$queryRaw`
        SELECT r.id FROM "documentRequest" r
        JOIN "appointment" a ON a."documentRequestId" = r.id
        WHERE a.date = ${target}::date AND a.status = 'Scheduled'
        ORDER BY r.id FOR UPDATE OF r`;
    }

    // Wait for in-flight bookings; no new booking can pass lockOpenDate until commit.
    const [day] = await tx.$queryRaw<{ isOpen: boolean; updatedAt: Date }[]>`
      SELECT "isOpen", "updatedAt" FROM "appointmentDate"
      WHERE date = ${target}::date FOR UPDATE`;
    const emails: StudentNotificationEmailInput[] = [];
    if (!day?.isOpen) return { success: true, cancelled: 0, emails } as const;

    const bookings = await tx.appointment.findMany({
      where: { date: target, status: "Scheduled" },
      orderBy: { id: "asc" },
      select: {
        id: true,
        updatedAt: true,
        timeSlot: true,
        documentRequestId: true,
        documentRequest: {
          select: {
            userId: true,
            referenceNumber: true,
            user: {
              select: {
                email: true,
                emailVerified: true,
                studentProfile: { select: { id: true, fullName: true } },
              },
            },
          },
        },
      },
    });
    // A count alone misses a replacement booking or an AM-to-PM change.
    const fingerprint = createHash("sha256")
      .update(
        JSON.stringify([
          target,
          day.updatedAt,
          bookings.map((b) => [b.id, b.updatedAt, b.timeSlot, b.documentRequest.userId]),
        ]),
      )
      .digest("hex");
    const groups = Map.groupBy(bookings, (b) => b.documentRequest.userId);
    if (bookings.length && choice?.version !== fingerprint) {
      return {
        success: false,
        count: bookings.length,
        students: groups.size,
        version: fingerprint,
      } satisfies ClosureReview;
    }

    await tx.appointmentDate.update({
      where: { date: target },
      data: { isOpen: false },
    });
    if (!bookings.length || choice?.mode !== "cancel") {
      return { success: true, cancelled: 0, emails } as const;
    }

    const updated = await tx.appointment.updateMany({
      where: {
        id: { in: bookings.map((b) => b.id) },
        date: target,
        status: "Scheduled",
      },
      data: {
        status: "Cancelled",
        notes: `Cancelled by admin: ${choice.reason}`,
      },
    });
    if (updated.count !== bookings.length)
      throw new Error("Bookings changed. Review the date again.");
    await tx.documentRequest.updateMany({
      where: { id: { in: bookings.map((b) => b.documentRequestId) } },
      data: { appointmentId: null },
    });

    const notices = [];
    for (const group of groups.values()) {
      const first = group[0];
      const { user } = first.documentRequest;
      const profile = user.studentProfile;
      if (!profile) throw new Error("Student profile not found");
      const title =
        group.length === 1 ? "Pickup cancelled" : "Pickups cancelled";
      const message = `The registrar cancelled your ${group.length === 1 ? "pickup" : "pickups"} on ${label}. Your requests and payments are unchanged. Open Track requests to choose a new pickup date.`;
      notices.push({
        studentProfileId: profile.id,
        title,
        message: `${message} Reason: ${choice.reason}`,
        type: "APPOINTMENT_CANCELLED_BY_ADMIN",
        relatedEntityType: "appointment",
        relatedEntityId: first.id,
      });
      const to = resolveRecipientEmail(user);
      if (to)
        emails.push({
          to,
          studentName: profile.fullName,
          subject: `${title} — ${label}`,
          title,
          message,
          tone: "danger",
          badgeText: "Cancelled",
          reason: choice.reason,
          details: group.map((b) => ({
            label: `${b.timeSlot} pickup`,
            value: b.documentRequest.referenceNumber,
          })),
          actionLabel: "Choose a new date",
          actionPath: "/dashboard/transactions",
        });
    }
    await tx.notification.createMany({ data: notices });
    return { success: true, cancelled: updated.count, emails } as const;
  });
}
