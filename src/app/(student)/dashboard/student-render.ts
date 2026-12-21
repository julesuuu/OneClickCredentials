import { cache } from "react";
import { requireStudent } from "@/lib/auth-guards";
import prisma from "@/lib/prisma";

// Share reads within one server render. Mutations still use the fresh guard.
export const requireStudentForRender = cache(requireStudent);

export const getProfileCompletion = cache(async (userId: string) => {
  const profile = await prisma.studentProfile.findUnique({
    where: { userId },
    select: { isProfileComplete: true },
  });
  return profile?.isProfileComplete === true;
});
