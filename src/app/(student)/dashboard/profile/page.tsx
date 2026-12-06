import { getProfile } from "./actions";
import { ProfileForm } from "./ProfileForm";

export default async function ProfilePage() {
  const data = await getProfile();

  if (!data) {
    return (
      <div className="max-w-2xl">
        <p className="text-muted-foreground">
          Complete your onboarding first to access your profile.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Edit profile</h1>
        <p className="text-muted-foreground mt-1.5">
          Update your applicant, contact, and student details. Fields are
          required unless marked optional.
        </p>
      </div>
      <ProfileForm initialData={data} />
    </div>
  );
}
