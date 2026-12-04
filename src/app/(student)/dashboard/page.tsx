import Link from "next/link";
import { format } from "date-fns";
import { AlertCircle, GraduationCap, Mail, User } from "lucide-react";
import { getProfile } from "./profile/actions";
import { InfoCard } from "@/components/dashboard/info-card";
import { ProfileAvatar } from "@/components/dashboard/profile-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { parseDateOnly } from "@/lib/appointment-rules";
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
              <Badge variant={data.isVerified ? "default" : "secondary"}>
                {data.isVerified ? "Verified" : "Unverified"}
              </Badge>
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

      {!data.isVerified && data.declineReason && (
        <div className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm">
          <AlertCircle className="mt-0.5 h-4 w-4 text-destructive" />
          <p>
            <span className="font-medium">Verification declined:</span>{" "}
            {data.declineReason}
          </p>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <InfoCard
          title="School Information"
          icon={GraduationCap}
          rows={[
            { label: "Student Number", value: data.studentNumber },
            { label: "LRN", value: data.lrn },
            { label: "Course", value: labelFor(course, data.course) },
            { label: "Year Level", value: labelFor(yearLevel, data.yearLevel) },
            {
              label: "Verification",
              value: data.isVerified ? "Verified" : "Unverified",
            },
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
              value: format(parseDateOnly(data.birthDate), "MMMM d, yyyy"),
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
