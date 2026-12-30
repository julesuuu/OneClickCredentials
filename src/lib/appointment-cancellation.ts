import type { Appointment, AppointmentCancellationSource } from "@/generated/prisma/client";
import type { requireStudent } from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import { resolveRequestStaffActor } from "@/lib/request-actor";

export interface CancellationActor {
  id: string;
  name: string;
  role: string;
  effectiveUserId?: string;
}

export function effectiveUserSnapshot(actor: CancellationActor) {
  return actor.effectiveUserId ? { effectiveUserId: actor.effectiveUserId } : {};
}

// Use the person operating the account, even when they used the student portal.
// Call only after requireStudent or requireAdmin has checked the effective user.
export async function cancellationActor(
  session: Awaited<ReturnType<typeof requireStudent>>,
): Promise<CancellationActor> {
  const { user } = session;
  if (user.role === "admin") {
    const origin = session.session.impersonatedBy;
    if (origin) {
      // requireAdmin already verified this superadmin's authority.
      const staff = await prisma.user.findUniqueOrThrow({
        where: { id: origin, role: "superadmin" },
        select: { name: true },
      });
      return { id: origin, name: staff.name, role: "superadmin", effectiveUserId: user.id };
    }
    return { id: user.id, name: user.name, role: "admin" };
  }
  const staff = await resolveRequestStaffActor(session);
  return staff
    ? { ...staff, effectiveUserId: user.id }
    : { id: user.id, name: user.name, role: "user" };
}

export function cancellationData(
  pickup: Pick<Appointment, "id" | "documentRequestId" | "date" | "timeSlot">,
  actor: CancellationActor,
  source: AppointmentCancellationSource,
  reason?: string,
) {
  return {
    appointmentId: pickup.id,
    documentRequestId: pickup.documentRequestId,
    date: pickup.date,
    timeSlot: pickup.timeSlot,
    actorUserId: actor.id,
    ...effectiveUserSnapshot(actor),
    actorName: actor.name,
    actorRole: actor.role,
    source,
    reason: reason?.trim() || null,
  };
}
