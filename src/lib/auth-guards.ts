import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function requireStudent() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  if (session.user.role === "admin") {
    throw new Error("Admins cannot access student payments");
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
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  if (session.user.role !== "admin") {
    throw new Error("Forbidden");
  }

  return session;
}
