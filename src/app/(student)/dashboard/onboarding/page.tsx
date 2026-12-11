import { redirect } from "next/navigation";
import { requireFreshSession, requireStudent } from "@/lib/auth-guards";
import { normalizeRole } from "@/lib/account-permissions";
import { getRoleHome } from "@/lib/role-routing";
import prisma from "@/lib/prisma";
import { OnboardingForm } from "./OnboardingForm";

export default async function OnboardingPage() {
  let session;
  try {
    session = await requireStudent();
  } catch {
    let destination = "/auth/sign-in";
    try {
      const fresh = await requireFreshSession();
      const role = normalizeRole(fresh.user.role);
      destination = fresh.session.impersonatedBy
        ? "/dashboard"
        : role
          ? getRoleHome(role)
          : "/auth/sign-in";
    } catch {
      destination = "/auth/sign-in";
    }
    redirect(destination);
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
