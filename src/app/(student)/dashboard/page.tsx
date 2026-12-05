import Link from "next/link";
import { GraduationCap, Mail, User } from "lucide-react";
import { getProfile } from "./profile/actions";
import { InfoCard } from "@/components/dashboard/info-card";
import { ProfileAvatar } from "@/components/dashboard/profile-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateOnly } from "@/lib/appointment-rules";
import { course, gender, yearLevel } from "./onboarding/data";

function labelFor(
  options: { value: string; name: string }[],
  value: string,
): string {
  return options.find((option) => option.value === value)?.name ?? value;
}

export default async function DashboardPage() {
  const data = await getProfile();

  if (!data) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-muted-foreground">
            Complete your profile to see your student information.
          </p>
          <Button className="mt-4" asChild>
            <Link href="/dashboard/onboarding">Complete Profile</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
          <ProfileAvatar image={data.image} name={data.fullName} />

          <div className="min-w-0 flex-1 space-y-2">
            <h1 className="truncate text-2xl font-bold tracking-tight">
              {data.fullName}
            </h1>
            <p className="truncate text-sm text-muted-foreground">
              {data.email}
            </p>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">{data.studentNumber}</Badge>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/dashboard/applications/new">New Application</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/dashboard/profile">Edit Information</Link>
            </Button>
          </div>
        </CardContent>
      </Card>


      <div className="grid gap-4 md:grid-cols-2">
        <InfoCard
          title="School Information"
          icon={GraduationCap}
          rows={[
            { label: "Student Number", value: data.studentNumber },
            { label: "LRN", value: data.lrn },
            { label: "Course", value: labelFor(course, data.course) },
            { label: "Year Level", value: labelFor(yearLevel, data.yearLevel) },
          ]}
        />

        <InfoCard
          title="Personal Information"
          icon={User}
          rows={[
            { label: "Full Name", value: data.fullName },
            { label: "Gender", value: labelFor(gender, data.gender) },
            {
              label: "Birth Date",
              value: formatDateOnly(data.birthDate, {
                month: "long",
                day: "numeric",
                year: "numeric",
              }),
            },
          ]}
        />

        <InfoCard
          title="Contact Details"
          icon={Mail}
          rows={[
            { label: "Email", value: data.email },
            { label: "Phone Number", value: data.phoneNumber },
          ]}
        />
      </div>
    </div>
  );
}
