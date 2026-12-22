import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { normalizeRole } from "@/lib/account-permissions";
import { isVerifiedSuperadminImpersonator } from "@/lib/impersonator";
import { getRoleHome } from "@/lib/role-routing";

/**
 * Typed guard failures. Messages intentionally match the legacy strings
 * ("Unauthorized" / "Forbidden") that server actions and clients surface,
 * so callers must branch on the type (see isAuthError), never on the message.
 */
export class UnauthorizedError extends Error {
  constructor() {
    super("Unauthorized");
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  constructor() {
    super("Forbidden");
    this.name = "ForbiddenError";
  }
}

export function isAuthError(
  error: unknown,
): error is UnauthorizedError | ForbiddenError {
  return error instanceof UnauthorizedError || error instanceof ForbiddenError;
}

export function logAndRethrowAuthError(message: string, error: unknown): never {
  unstable_rethrow(error);
  console.error(message, error);
  throw error;
}

// For application guards only. Provider hooks must not call back into getSession.
export async function requireFreshSession(requestHeaders?: Headers) {
  const session = await auth.api.getSession({
    headers: requestHeaders ?? await headers(),
    query: { disableCookieCache: true },
  });

  if (!session?.user?.id) {
    throw new UnauthorizedError();
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true, banned: true, banExpires: true },
  });

  if (!user) {
    throw new UnauthorizedError();
  }

  if (user.banned && (!user.banExpires || user.banExpires.getTime() > Date.now())) {
    throw new ForbiddenError();
  }

  return {
    ...session,
    user: { ...session.user, role: user.role ?? undefined },
  };
}

/**
 * Single destination rule for every guard failure in the root page, the
 * role layouts, and the student pages. Resolves from authoritative fresh
 * role data: impersonated student sessions go to the effective student's
 * dashboard, a superadmin-impersonated admin session goes to the admin
 * home, known roles go to their own home (never back to a layout that
 * rejected them), and banned or unknown-role sessions go to sign-in. Returns null
 * only for unauthenticated/deleted-user sessions so callers can choose
 * (root renders the landing page; gated layouts/pages redirect to sign-in).
 * Non-auth infrastructure errors are logged and rethrown, never converted
 * into a sign-in redirect.
 */
export async function resolveAuthDestination(requestHeaders?: Headers): Promise<string | null> {
  try {
    const session = await requireFreshSession(requestHeaders);
    if (session.session.impersonatedBy) {
      const impersonatedRole = normalizeRole(session.user.role);
      if (
        impersonatedRole === "admin" &&
        (await isVerifiedSuperadminImpersonator(session.session.impersonatedBy))
      ) {
        return getRoleHome("admin");
      }
      return impersonatedRole === "user" ? "/dashboard" : "/auth/sign-in";
    }
    const role = normalizeRole(session.user.role);
    return role ? getRoleHome(role) : "/auth/sign-in";
  } catch (error) {
    if (error instanceof UnauthorizedError) return null;
    if (error instanceof ForbiddenError) return "/auth/sign-in";
    logAndRethrowAuthError("Failed to resolve auth redirect destination", error);
  }
}

export async function requireStudent() {
  const session = await requireFreshSession();

  if (normalizeRole(session.user.role) !== "user") {
    throw new ForbiddenError();
  }

  return session;
}

export class IncompleteStudentProfileError extends Error {}

export async function requireCompleteStudentProfile() {
  const session = await requireStudent();
  const profile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true, isProfileComplete: true },
  });

  if (!profile?.isProfileComplete) {
    throw new IncompleteStudentProfileError("Complete your profile before requesting documents.");
  }

  return { session, profile };
}

export async function requireAdmin() {
  const session = await requireFreshSession();

  if (normalizeRole(session.user.role) !== "admin") {
    throw new ForbiddenError();
  }
  // An impersonated admin session is valid only while its originator is
  // still a verified superadmin; ordinary impersonated sessions (students)
  // never reach here because their effective role is not admin.
  if (
    session.session.impersonatedBy &&
    !(await isVerifiedSuperadminImpersonator(session.session.impersonatedBy))
  ) {
    throw new ForbiddenError();
  }

  return session;
}

export async function requireSuperadmin() {
  const session = await requireFreshSession();

  if (normalizeRole(session.user.role) !== "superadmin" || session.session.impersonatedBy) {
    throw new ForbiddenError();
  }

  return session;
}
