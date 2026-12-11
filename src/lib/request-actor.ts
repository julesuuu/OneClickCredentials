import type { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { ForbiddenError } from "@/lib/auth-guards";
import { normalizeRole } from "@/lib/account-permissions";

export interface RequestStaffActor {
  id: string;
  name: string;
  role: "admin" | "superadmin";
}

/**
 * Resolves the staff actor behind an impersonated student session.
 *
 * Identity comes only from the provider-verified `session.impersonatedBy`;
 * callers must never supply actor identity from form/client input. The
 * impersonator and the effective target are revalidated against current
 * persisted state, so a stale session cannot preserve revoked staff access:
 * a missing or actively banned impersonator, a demotion to a non-staff (or
 * unknown) role, impersonator === target, or a target promoted out of the
 * ordinary student role all reject with `ForbiddenError`.
 *
 * Returns null for ordinary (non-impersonated) sessions.
 */
export async function resolveRequestStaffActor(
  session: typeof auth.$Infer.Session,
): Promise<RequestStaffActor | null> {
  const impersonatedBy = session?.session?.impersonatedBy;
  if (!impersonatedBy) {
    return null;
  }

  const effectiveTargetId = session.user.id;
  if (impersonatedBy === effectiveTargetId) {
    throw new ForbiddenError();
  }

  const impersonator = await prisma.user.findUnique({
    where: { id: impersonatedBy },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      banned: true,
      banExpires: true,
    },
  });

  if (!impersonator) {
    throw new ForbiddenError();
  }

  // Active-ban rule mirrors requireFreshSession: a ban with no expiry, or
  // one expiring in the future, is active; an expiry at/before now is not.
  const banExpiresAt = impersonator.banExpires
    ? new Date(impersonator.banExpires).getTime()
    : null;
  if (
    impersonator.banned &&
    (banExpiresAt === null || banExpiresAt > Date.now())
  ) {
    throw new ForbiddenError();
  }

  const staffRole = normalizeRole(impersonator.role);
  if (staffRole !== "admin" && staffRole !== "superadmin") {
    throw new ForbiddenError();
  }

  const effectiveTarget = await prisma.user.findUnique({
    where: { id: effectiveTargetId },
    select: { id: true, role: true },
  });

  // The impersonated account must still be an ordinary student. Unknown
  // roles normalize to null and are rejected alongside staff roles.
  if (!effectiveTarget || normalizeRole(effectiveTarget.role) !== "user") {
    throw new ForbiddenError();
  }

  return {
    id: impersonator.id,
    name: impersonator.name || impersonator.email,
    role: staffRole,
  };
}
