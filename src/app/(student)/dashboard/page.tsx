import Link from "next/link";
import { GraduationCap, Mail, User } from "lucide-react";
import { getProfile } from "./profile/actions";
import { ProfileSection } from "@/components/dashboard/profile-section";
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
      <Card className="mx-auto w-full max-w-3xl">
        <CardContent className="py-12 text-center">
          <h1 className="mb-2 text-xl font-semibold">Student profile</h1>
          <p className="text-sm text-muted-foreground">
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
    <div className="mx-auto w-full max-w-3xl">
      <Card>
        <CardContent className="flex flex-col items-center gap-4 border-b border-border/70 pt-2 pb-6 text-center sm:flex-row sm:flex-wrap sm:items-center sm:gap-5 sm:text-left">
          <ProfileAvatar image={data.image} name={data.fullName} />

          <div className="flex w-full min-w-0 flex-col items-center gap-1 sm:flex-1 sm:items-start">
            <h1 className="wrap-anywhere text-xl font-semibold tracking-tight uppercase text-foreground">
              {data.fullName}
            </h1>
            <p className="wrap-anywhere text-sm text-muted-foreground">
              {data.email}
            </p>
            {data.studentNumber && data.studentNumber !== "N/A" && (
              <Badge
                variant="secondary"
                className="mt-1.5 font-mono text-xs uppercase tabular-nums"
              >
                Student no. {data.studentNumber}
              </Badge>
            )}
            <Button asChild variant="link" className="min-h-11 md:hidden">
              <Link href="/dashboard/profile">Edit profile</Link>
            </Button>
          </div>

          <div className="flex flex-wrap justify-center gap-2 sm:justify-end">
            <Button asChild className="min-h-11 md:min-h-9">
              <Link href="/dashboard/requests/new">New Request</Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="hidden min-h-9 md:inline-flex"
            >
              <Link href="/dashboard/profile">Edit profile</Link>
            </Button>
            <Button asChild variant="outline" className="min-h-11 md:hidden">
              <Link href="/dashboard/transactions">Track requests</Link>
            </Button>
          </div>
        </CardContent>
        <CardContent className="flex flex-col gap-7 pt-2 pb-4">
          <ProfileSection
            title="Applicant information"
            icon={User}
            columns={3}
            rows={[
              { label: "First name", value: data.firstName },
              { label: "Middle name", value: data.middleName },
              { label: "Last name", value: data.lastName },
              { label: "Nickname", value: data.nickname },
              {
                label: "Date of birth",
                value: formatDateOnly(data.birthDate, {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                }),
              },
              { label: "Gender", value: labelFor(gender, data.gender) },
              { label: "Citizenship", value: data.citizenship },
              { label: "Civil status", value: data.civilStatus },
            ]}
          />

          <ProfileSection
            title="Contact details"
            icon={Mail}
            rows={[
              { label: "Address", value: data.address, fullWidth: true },
              { label: "Mobile number", value: data.phoneNumber },
              { label: "Email", value: data.email, preserveCase: true },
            ]}
          />
          <ProfileSection
            title="Student details"
            icon={GraduationCap}
            rows={[
              { label: "Learner Reference Number", value: data.lrn },
              {
                label: "Student number",
                value: data.studentNumber === "N/A" ? null : data.studentNumber,
              },
              {
                label: "Year level",
                value: labelFor(yearLevel, data.yearLevel),
              },
              { label: "Course", value: labelFor(course, data.course) },
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}
