import { redirect } from "next/navigation";
import type { Metadata } from "next";
import {
  isAuthError,
  logAndRethrowAuthError,
  resolveAuthDestination,
} from "@/lib/auth-guards";
import { getProfileCompletion, requireStudentForRender } from "../student-render";
import { OnboardingForm } from "./OnboardingForm";

export const metadata: Metadata = { title: "Student profile setup" };

export default async function OnboardingPage() {
  let session;
  try {
    session = await requireStudentForRender();
  } catch (error) {
    if (!isAuthError(error)) {
      logAndRethrowAuthError("Onboarding page guard failed", error);
    }
    redirect((await resolveAuthDestination()) ?? "/auth/sign-in");
  }

  if (await getProfileCompletion(session.user.id)) {
    redirect("/dashboard");
  }

  return <OnboardingForm email={session.user.email} />;
}
