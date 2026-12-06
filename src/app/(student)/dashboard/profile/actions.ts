"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import prisma from "@/lib/prisma";
import { studentFormSchema } from "../onboarding/types";

const profileUpdateSchema = studentFormSchema.omit({
  lrn: true,
  studentNumber: true,
});

export async function getProfile() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return null;

  const [profile, user] = await Promise.all([
    prisma.studentProfile.findUnique({
      where: { userId: session.user.id },
      select: {
        fullName: true,
        firstName: true,
        middleName: true,
        lastName: true,
        nickname: true,
        civilStatus: true,
        citizenship: true,
        address: true,

        gender: true,
        birthDate: true,
        phoneNumber: true,
        contactEmail: true,
        lrn: true,
        studentNumber: true,
        course: true,
        yearLevel: true,
        isProfileComplete: true,
      },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { name: true, image: true },
    }),
  ]);

  if (!profile?.isProfileComplete) return null;

  return {
    ...profile,
    birthDate: profile.birthDate.toISOString().split("T")[0],
    email: profile.contactEmail ?? session.user.email,
    name: user?.name ?? session.user.name,
    image: user?.image ?? null,
  };
}

export async function updateProfile(formData: unknown) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    const validated = profileUpdateSchema.safeParse(formData);
    if (!validated.success) {
      return {
        success: false,
        error: validated.error.issues.map((i) => i.message).join(", "),
      };
    }

    await prisma.studentProfile.update({
      where: { userId: session.user.id },
      data: {
        ...validated.data,
        nickname: validated.data.nickname || null,
        fullName: [
          validated.data.firstName,
          validated.data.middleName,
          validated.data.lastName,
        ].join(" "),
        birthDate: new Date(validated.data.birthDate),
      },
    });

    return { success: true };
  } catch (error) {
    console.error("Profile update error:", error);
    return { success: false, error: "Failed to update profile" };
  }
}
