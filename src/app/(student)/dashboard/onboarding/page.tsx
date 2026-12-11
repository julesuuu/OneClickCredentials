import { redirect } from "next/navigation";
import {
  isAuthError,
  requireStudent,
  resolveAuthDestination,
} from "@/lib/auth-guards";
import prisma from "@/lib/prisma";
import { OnboardingForm } from "./OnboardingForm";

export default async function OnboardingPage() {
  let session;
  try {
    session = await requireStudent();
  } catch (error) {
    if (!isAuthError(error)) {
      console.error("Onboarding page guard failed", error);
      throw error;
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
