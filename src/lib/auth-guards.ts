import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { normalizeRole } from "@/lib/account-permissions";

// For application guards only. Provider hooks must not call back into getSession.
export async function requireFreshSession() {
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableCookieCache: true },
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true, banned: true, banExpires: true },
  });

  if (!user) {
    throw new Error("Unauthorized");
  }

  if (user.banned && (!user.banExpires || user.banExpires.getTime() > Date.now())) {
    throw new Error("Forbidden");
  }

  return {
    ...session,
    user: { ...session.user, role: user.role ?? undefined },
  };
}

export async function requireStudent() {
  const session = await requireFreshSession();

  if (normalizeRole(session.user.role) !== "user") {
    throw new Error("Forbidden");
  }

  return session;
}

export async function requireCompleteStudentProfile() {
  const session = await requireStudent();
  const profile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true, isProfileComplete: true },
  });

  if (!profile?.isProfileComplete) {
    throw new Error("Complete your profile before requesting documents.");
  }

  return { session, profile };
}

export async function requireAdmin() {
  const session = await requireFreshSession();

  if (normalizeRole(session.user.role) !== "admin" || session.session.impersonatedBy) {
    throw new Error("Forbidden");
  }

  return session;
}

export async function requireSuperadmin() {
  const session = await requireFreshSession();

  if (normalizeRole(session.user.role) !== "superadmin" || session.session.impersonatedBy) {
    throw new Error("Forbidden");
  }

  return session;
}
