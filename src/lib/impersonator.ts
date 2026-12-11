import prisma from "@/lib/prisma";
import { isActivelyBanned, normalizeRole } from "@/lib/account-permissions";

/**
 * Fresh check that an impersonation session's originator is still an
 * unbanned superadmin. The provider-verified `session.impersonatedBy` is
 * only an ID claim; authorization must revalidate it against current
 * persisted state so a demoted or banned superadmin's lingering
 * impersonation session stops working immediately.
 */
export async function isVerifiedSuperadminImpersonator(
  impersonatedBy: string | null | undefined,
): Promise<boolean> {
  if (!impersonatedBy) return false;
  const impersonator = await prisma.user.findUnique({
    where: { id: impersonatedBy },
    select: { role: true, banned: true, banExpires: true },
  });
  if (!impersonator) return false;
  return (
    normalizeRole(impersonator.role) === "superadmin" &&
    !isActivelyBanned(impersonator)
  );
}
