import prisma from "@/lib/prisma";

/**
 * Fixed PostgreSQL advisory-lock key serializing first-superadmin
 * provisioning. Every bootstrap run takes this key as a transaction-scoped
 * lock (`pg_advisory_xact_lock`), so concurrent runs queue on it and only
 * one can observe "no superadmin exists" before promoting. The value is
 * the provisioning date (2026-12-11) with the task suffix appended; it must
 * never change once deployed, or concurrent runs during a rollout could
 * take different locks and race.
 */
export const SUPERADMIN_BOOTSTRAP_LOCK_KEY = 2026121106;

/**
 * Expected bootstrap refusals. Messages are operator-safe: they never
 * include credentials, tokens, or connection details, so the CLI may print
 * them verbatim. Callers must branch on the type, never on the message.
 */
export class BootstrapSuperadminError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BootstrapSuperadminError";
  }
}

/**
 * Promotes one existing, verified, unbanned account to `superadmin` — the
 * only way a superadmin is provisioned. Never creates a user or credential
 * and never promotes anyone automatically.
 *
 * Runs in a single transaction under a fixed advisory lock so concurrent
 * bootstrap runs cannot both provision a superadmin. Inside the lock the
 * target is always validated first — a missing, unverified, or actively
 * banned account is refused even if it (or another account) already holds
 * the superadmin role. Only then does the idempotence check apply: a
 * target that already carries the `superadmin` role returns
 * `"already-superadmin"`, a different account is refused when a
 * superadmin already exists, and otherwise the target is promoted and
 * its existing sessions are revoked in the same transaction so it must
 * sign in again with the new role.
 */
export async function bootstrapSuperadmin(
  email: string,
): Promise<"promoted" | "already-superadmin"> {
  const normalizedEmail =
    typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!normalizedEmail) {
    throw new BootstrapSuperadminError(
      "Superadmin bootstrap requires an email address.",
    );
  }

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT pg_advisory_xact_lock(${SUPERADMIN_BOOTSTRAP_LOCK_KEY})
    `;

    const target = await tx.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        id: true,
        emailVerified: true,
        role: true,
        banned: true,
        banExpires: true,
      },
    });

    // Validation precedes idempotence unconditionally: a missing,
    // unverified, or actively banned target is refused even when it (or
    // another account) already holds the superadmin role.
    if (!target) {
      throw new BootstrapSuperadminError(
        "No existing account matches that email; bootstrap does not create accounts.",
      );
    }

    if (!target.emailVerified) {
      throw new BootstrapSuperadminError(
        "That account's email is not verified; bootstrap refuses unverified accounts.",
      );
    }

    // Active-ban rule mirrors requireFreshSession: a ban with no expiry,
    // or one expiring in the future, is active; an expiry at/before now
    // (including exactly now) is not.
    const banExpiresAt = target.banExpires
      ? new Date(target.banExpires).getTime()
      : null;
    if (
      target.banned &&
      (banExpiresAt === null || banExpiresAt > Date.now())
    ) {
      throw new BootstrapSuperadminError(
        "That account is banned; bootstrap refuses actively banned accounts.",
      );
    }

    // The persisted target role subsumes the multi-superadmin case: this
    // account itself already holding the role is the idempotent rerun,
    // regardless of which superadmin row a findFirst would return.
    if (target.role === "superadmin") {
      return "already-superadmin" as const;
    }

    const existingSuperadmin = await tx.user.findFirst({
      where: { role: "superadmin" },
      select: { id: true },
    });
    if (existingSuperadmin) {
      throw new BootstrapSuperadminError(
        "A superadmin already exists; bootstrap refuses to provision a different account.",
      );
    }

    await tx.user.update({
      where: { id: target.id },
      data: { role: "superadmin" },
    });
    await tx.session.deleteMany({
      where: { userId: target.id },
    });

    return "promoted" as const;
  });
}
