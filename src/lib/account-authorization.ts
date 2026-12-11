import type { Prisma } from "@/generated/prisma/client";
import { ForbiddenError, requireFreshSession } from "@/lib/auth-guards";
import { normalizeRole, type AccountActor } from "@/lib/account-permissions";

export async function requireAccountManager(): Promise<AccountActor> {
  const session = await requireFreshSession();
  const role = normalizeRole(session.user.role);

  if ((role !== "admin" && role !== "superadmin") || session.session.impersonatedBy) {
    throw new ForbiddenError();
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
