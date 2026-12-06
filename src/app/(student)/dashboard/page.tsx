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
        <CardContent className="flex flex-col items-center gap-3 border-b pt-2 pb-5 text-center sm:flex-row sm:flex-wrap sm:gap-5 sm:text-left">
          <ProfileAvatar image={data.image} name={data.fullName} />

          <div className="flex w-full min-w-0 flex-col items-center gap-1 sm:flex-1 sm:items-start">
            <h1 className="wrap-anywhere text-xl font-semibold tracking-tight uppercase">
              {data.fullName}
            </h1>
            <p className="wrap-anywhere text-sm text-muted-foreground uppercase">
              {data.email}
            </p>
            {data.studentNumber && data.studentNumber !== "N/A" && (
              <Badge variant="outline" className="mt-1 uppercase">
                Student no. {data.studentNumber}
              </Badge>
            )}
            <Button asChild variant="link" className="min-h-11 md:hidden">
              <Link href="/dashboard/profile">Edit profile</Link>
            </Button>
          </div>

          <div className="flex flex-wrap justify-center gap-2 sm:justify-end">
            <Button asChild className="min-h-11 md:min-h-10">
              <Link href="/dashboard/applications/new">New Application</Link>
            </Button>
            <Button asChild variant="link" className="min-h-11 underline md:hidden">
              <Link href="/dashboard/transactions">Track my applications</Link>
            </Button>
            <Button asChild variant="outline" className="hidden min-h-10 md:inline-flex">
              <Link href="/dashboard/profile">Edit profile</Link>
            </Button>
          </div>
        </CardContent>
        <CardContent className="flex flex-col gap-8 py-2">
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
              { label: "Email", value: data.email },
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
