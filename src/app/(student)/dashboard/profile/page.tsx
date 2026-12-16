import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getProfile } from "./actions";
import { ProfileForm } from "./ProfileForm";

export const metadata: Metadata = { title: "Edit profile" };

export default async function ProfilePage() {
  const result = await getProfile();

  if (result.status === "unauthorized") {
    redirect("/auth/sign-in");
  }
  if (result.status === "incomplete") {
    redirect("/dashboard/onboarding");
  }
  const data = result.data;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Edit profile
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Update your applicant, contact, and student details. Fields are
          required unless marked optional.
        </p>
      </div>
      <ProfileForm initialData={data} />
    </div>
  );
}
