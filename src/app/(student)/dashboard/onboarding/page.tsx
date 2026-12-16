import { redirect } from "next/navigation";
import type { Metadata } from "next";
import {
  isAuthError,
  logAndRethrowAuthError,
  requireStudent,
  resolveAuthDestination,
} from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import { OnboardingForm } from "./OnboardingForm";

export const metadata: Metadata = { title: "Student profile setup" };

export default async function OnboardingPage() {
  let session;
  try {
    session = await requireStudent();
  } catch (error) {
    if (!isAuthError(error)) {
      logAndRethrowAuthError("Onboarding page guard failed", error);
    }
    redirect((await resolveAuthDestination()) ?? "/auth/sign-in");
  }

  const studentProfile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { isProfileComplete: true },
  });

  if (studentProfile?.isProfileComplete) {
    redirect("/dashboard");
  }

  return <OnboardingForm email={session.user.email} />;
}
