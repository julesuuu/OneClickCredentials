"use server";

import { requireStudent } from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import { normalizedCitizenship, studentFormSchema } from "./types";

export async function submitOnboardingAction(formData: unknown) {
  let session;
  try {
    session = await requireStudent();
  } catch {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  try {

    const validationResult = studentFormSchema.safeParse(formData);
    if (!validationResult.success) {
      const errorMessages = validationResult.error.issues
        .map((issue) => issue.message)
        .join(", ");
      return { success: false, error: `Validation failed: ${errorMessages}` };
    }

    const {
      otherCitizenship,
      ...validatedData
    } = validationResult.data;

    const profile = {
      ...validatedData,
      citizenship: normalizedCitizenship(
        validatedData.citizenship,
        otherCitizenship,
      ),
      fullName: [
        validatedData.firstName,
        validatedData.middleName,
        validatedData.lastName,
      ]
        .filter(Boolean)
        .join(" "),
      nickname: validatedData.nickname || null,
      middleName: validatedData.middleName || null,
      birthDate: new Date(validatedData.birthDate),
      lrn: validatedData.lrn || null,
      isProfileComplete: true,
    };
    await prisma.$transaction(async (tx) => {
      await tx.studentProfile.upsert({
        where: { userId: session.user.id },
        update: profile,
        create: { ...profile, userId: session.user.id },
      });
      await tx.user.update({
        where: { id: session.user.id },
        data: { name: profile.fullName },
      });
    });

    return { success: true };
  } catch (error: unknown) {
    console.error("Onboarding submission error:", error);

    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002" &&
      "meta" in error
    ) {
      const meta = error.meta as { target?: string[] };
      const target = meta?.target;
      if (target?.includes("lrn")) {
        return {
          success: false,
          error: "This LRN is already registered.",
          field: "lrn",
        };
      }
      if (target?.includes("studentNumber")) {
        return {
          success: false,
          error: "This student number is already registered.",
          field: "studentNumber",
        };
      }
      if (target?.includes("userId")) {
        return {
          success: false,
          error: "A profile already exists for this user.",
        };
      }
    }

    return {
      success: false,
      error: "An unexpected error occurred during onboarding.",
    };
  }
}
