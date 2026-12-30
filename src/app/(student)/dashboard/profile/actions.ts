"use server";

import { isAuthError, logAndRethrowAuthError, requireStudent } from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import { photoProvider } from "@/lib/photo-provider";
import { PRIVATE_PHOTO_PATH } from "@/lib/profile-photo";
import { requireStudentForRender } from "../student-render";
import {
  normalizedCitizenship,
  profileUpdateSchema,
} from "../onboarding/types";

export type ProfileData = NonNullable<Awaited<ReturnType<typeof fetchProfile>>>;

export type ProfileResult =
  | { status: "ok"; data: ProfileData }
  | { status: "unauthorized" }
  | { status: "incomplete" };

async function fetchProfile(userId: string, email: string, name: string) {
  const [profile, user] = await Promise.all([
    prisma.studentProfile.findUnique({
      where: { userId },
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
        lrn: true,
        studentNumber: true,
        course: true,
        yearLevel: true,
        isProfileComplete: true,
      },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, image: true },
    }),
  ]);

  if (!profile?.isProfileComplete) return null;

  const provider = photoProvider();
  const image = user?.image ?? null;
  return {
    ...profile,
    birthDate: profile.birthDate.toISOString().split("T")[0],
    email,
    name: user?.name ?? name,
    image: provider === "uploadthing" || image?.startsWith(PRIVATE_PHOTO_PATH) ? image : null,
    photoProvider: provider,
  } as const;
}

export async function getProfile(): Promise<ProfileResult> {
  let session;
  try {
    session = await requireStudentForRender();
  } catch (error) {
    if (!isAuthError(error)) {
      logAndRethrowAuthError("Student profile guard failed", error);
    }
    return { status: "unauthorized" };
  }

  const data = await fetchProfile(
    session.user.id,
    session.user.email,
    session.user.name,
  );
  if (!data) return { status: "incomplete" };
  return { status: "ok", data };
}

export async function updateProfile(formData: unknown) {
  let session;
  try {
    session = await requireStudent();
  } catch (error) {
    if (!isAuthError(error)) {
      logAndRethrowAuthError("Student profile update guard failed", error);
    }
    return { success: false, error: "Sign in again to update your profile." };
  }

  try {

    const validated = profileUpdateSchema.safeParse(formData);
    if (!validated.success) {
      const fieldErrors = validated.error.issues.reduce<
        Record<string, string[]>
      >((errors, issue) => {
        const field = String(issue.path[0] ?? "profile");
        errors[field] ??= [];
        errors[field].push(issue.message);
        return errors;
      }, {});
      return {
        success: false,
        error: validated.error.issues.map((i) => i.message).join(", "),
        fieldErrors,
      };
    }

    const { otherCitizenship, ...profileValues } = validated.data;

    const fullName = [
      profileValues.firstName,
      profileValues.middleName,
      profileValues.lastName,
    ]
      .filter(Boolean)
      .join(" ");

    await prisma.$transaction(async (tx) => {
      await tx.studentProfile.update({
        where: { userId: session.user.id },
        data: {
          ...profileValues,
          citizenship: normalizedCitizenship(
            profileValues.citizenship,
            otherCitizenship,
          ),
          nickname: profileValues.nickname || null,
          middleName: profileValues.middleName || null,
          fullName,
          birthDate: new Date(validated.data.birthDate),
        },
      });
      await tx.user.update({
        where: { id: session.user.id },
        data: { name: fullName },
      });
    });

    return { success: true };
  } catch (error) {
    console.error("Profile update error:", error);
    return { success: false, error: "Failed to update profile" };
  }
}
