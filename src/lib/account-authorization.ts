import type { Prisma } from "@/generated/prisma/client";
import { ForbiddenError, requireFreshSession } from "@/lib/auth-guards";
import { normalizeRole, type AccountActor } from "@/lib/account-permissions";
import { isVerifiedSuperadminImpersonator } from "@/lib/impersonator";

export async function requireAccountManager(): Promise<AccountActor> {
  const session = await requireFreshSession();
  const role = normalizeRole(session.user.role);
  const impersonatedBy = session.session.impersonatedBy ?? undefined;

  if (role !== "admin" && role !== "superadmin") {
    throw new ForbiddenError();
  }
  if (impersonatedBy) {
    // Only a verified superadmin impersonating an admin manages accounts,
    // acting strictly as that admin (see canManageAccount).
    if (
      role !== "admin" ||
      !(await isVerifiedSuperadminImpersonator(impersonatedBy))
    ) {
      throw new ForbiddenError();
    }
    return { id: session.user.id, role, impersonatedBy };
  }

  return { id: session.user.id, role };
}

export function accountVisibilityWhere(actor: AccountActor): Prisma.UserWhereInput {
  if (actor.role === "superadmin") return {};
  if (actor.role !== "admin") throw new ForbiddenError();

  return {
    id: { not: actor.id },
    OR: [{ role: "user" }, { role: null }, { role: "" }],
  };
}
