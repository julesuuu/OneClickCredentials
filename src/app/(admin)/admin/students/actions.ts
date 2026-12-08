"use server";

import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guards";

export async function getStudentRequests(profileId: string) {
  await requireAdmin();
  return prisma.documentRequest.findMany({
    where: { user: { studentProfile: { id: profileId } } },
    select: { id: true, referenceNumber: true, status: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function getStudents() {
  await requireAdmin();

  const students = await prisma.studentProfile.findMany({
    select: {
      id: true,
      fullName: true,
      studentNumber: true,
      course: true,
      yearLevel: true,
      isProfileComplete: true,
      user: {
        select: {
          email: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return students;
}
