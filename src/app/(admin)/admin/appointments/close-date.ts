import { createHash } from "node:crypto";
import { z } from "zod";
import { cancellationData, type CancellationActor } from "@/lib/appointment-cancellation";
import { formatDateOnly } from "@/lib/appointment-rules";
import type { StudentNotificationEmailInput } from "@/lib/email";
import prisma from "@/lib/prisma";
import { resolveRecipientEmail } from "@/lib/recipient-email";

const version = z.string().length(64);
const decision = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("keep"), version }),
  z.object({ mode: z.literal("reopen"), version }),
  z.object({
    mode: z.literal("cancel"),
    version,
    reason: z.string().trim().min(1).max(500),
  }),
]);

export type ClosureDecision = z.infer<typeof decision>;
export interface ClosureReview {
  success: false;
  closed: boolean;
  count: number;
  students: number;
  version: string;
}

export async function changeDate(
  target: Date,
  intent: boolean | "review",
  actor: CancellationActor,
  input?: ClosureDecision,
) {
  const choice = decision.optional().parse(input);
  if (
    choice &&
    (intent === "review" || (choice.mode === "reopen") !== intent)
  ) {
    throw new Error("Invalid pickup date action.");
  }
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
    const emails: (StudentNotificationEmailInput & { cancellationIds: number[] })[] = [];
    const saved = (isOpen: boolean, hasPickups: boolean, cancelled = 0) =>
      ({ success: true, isOpen, hasPickups, cancelled, emails }) as const;
    if (!day) {
      if (intent !== true || choice) return saved(false, false);
      await tx.appointmentDate.upsert({
        where: { date: target },
        create: { date: target, isOpen: true },
        update: {},
      });
      return saved(true, false);
    }

    const bookings = await tx.appointment.findMany({
      where: { date: target, status: "Scheduled" },
      orderBy: { id: "asc" },
      select: {
        id: true,
        date: true,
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
          day.isOpen,
          day.updatedAt,
          bookings.map((b) => [
            b.id,
            b.updatedAt,
            b.timeSlot,
            b.documentRequest.userId,
          ]),
        ]),
      )
      .digest("hex");
    const groups = Map.groupBy(bookings, (b) => b.documentRequest.userId);
    const occupied = bookings.length > 0;
    // A review never changes availability, even if the last pickup moved away.
    if (!occupied && choice) return saved(day.isOpen, false);
    if (occupied && (intent === "review" || choice?.version !== fingerprint)) {
      return {
        success: false,
        closed: !day.isOpen,
        count: bookings.length,
        students: groups.size,
        version: fingerprint,
      } satisfies ClosureReview;
    }

    if (intent === "review") return saved(day.isOpen, occupied);
    if (day.isOpen !== intent) {
      await tx.appointmentDate.update({
        where: { date: target },
        data: { isOpen: intent },
      });
    }
    if (choice?.mode !== "cancel") return saved(intent, occupied);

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
    const events = await tx.appointmentCancellation.createManyAndReturn({
      data: bookings.map((booking) => ({
        ...cancellationData(booking, actor, "DATE_CLOSURE", choice.reason),
        closureEmail: resolveRecipientEmail(booking.documentRequest.user) ? "pending" : "skipped",
      })),
      select: { id: true, appointmentId: true },
    });
    const eventIds = new Map(events.map((event) => [event.appointmentId, event.id]));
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
          cancellationIds: group.map((booking) => eventIds.get(booking.id)!),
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
    return saved(false, false, updated.count);
  });
}
