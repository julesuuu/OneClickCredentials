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
    <div className="space-y-8 mx-auto max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Profile</h1>
        <p className="text-muted-foreground mt-1.5">
          Manage your personal information
        </p>
      </div>
      <ProfileForm initialData={data} />
    </div>
  );
}
