import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap, Mail, Pencil, User } from "lucide-react";
import { getProfile } from "./profile/actions";
import { ProfileSection } from "@/components/dashboard/profile-section";
import { ProfileAvatar } from "@/components/dashboard/profile-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateOnly } from "@/lib/appointment-rules";
import { course, gender, yearLevel } from "./onboarding/data";

export const metadata: Metadata = { title: "Dashboard" };

function labelFor(
  options: { value: string; name: string }[],
  value: string,
): string {
  return options.find((option) => option.value === value)?.name ?? "Not provided";
}

export default async function DashboardPage() {
  const profileResult = await getProfile();

  if (profileResult.status === "unauthorized") {
    return (
      <Card className="mx-auto w-full max-w-3xl">
        <CardContent className="py-12 text-center">
          <h1 className="mb-2 text-xl font-semibold">Sign in required</h1>
          <p className="text-sm text-muted-foreground">Sign in again to view your dashboard.</p>
          <Button className="mt-4" asChild><Link href="/auth/sign-in">Sign in</Link></Button>
        </CardContent>
      </Card>
    );
  }

  if (profileResult.status === "incomplete") {
    return (
      <Card className="mx-auto w-full max-w-3xl">
        <CardContent className="py-12 text-center">
          <h1 className="mb-2 text-xl font-semibold">Complete your profile</h1>
          <p className="text-sm text-muted-foreground">Finish the required information before requesting credentials.</p>
          <Button className="mt-4" asChild><Link href="/dashboard/onboarding">Complete Profile</Link></Button>
        </CardContent>
      </Card>
    );
  }

  const data = profileResult.data;
  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <Card className="py-2">
        <CardContent className="flex flex-col items-center gap-4 py-2 text-center sm:flex-row sm:flex-wrap sm:items-center sm:gap-5 sm:text-left">
          <ProfileAvatar image={data.image} name={data.fullName} />

          <div className="flex w-full min-w-0 flex-col items-center gap-1 sm:flex-1 sm:items-start">
            <h1 className="wrap-anywhere text-xl font-semibold tracking-tight text-foreground">{data.fullName}</h1>
            <p className="wrap-anywhere text-sm text-muted-foreground">
              {data.email}
            </p>
            {data.studentNumber && data.studentNumber !== "N/A" && (
              <Badge variant="secondary" className="mt-1.5 font-mono text-xs tabular-nums">
                Student no. {data.studentNumber}
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-2 sm:justify-end">
            <Button asChild className="min-h-11 sm:min-h-9">
              <Link href="/dashboard/requests/new">New Request</Link>
            </Button>
            <Button asChild variant="outline" className="min-h-11 sm:min-h-9">
              <Link href="/dashboard/transactions">Track requests</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="@container py-2">
        <CardContent className="flex flex-col gap-5 py-2">
          <ProfileSection
            title="Personal Information"
            icon={User}
            action={
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="min-h-11 shrink-0 sm:min-h-8"
              >
                <Link href="/dashboard/profile">
                  <Pencil aria-hidden="true" className="size-3.5" />
                  Edit profile
                </Link>
              </Button>
            }
            rows={[
              { label: "First name", value: data.firstName },
              { label: "Middle name", value: data.middleName },
              { label: "Last name", value: data.lastName },
              { label: "Nickname", value: data.nickname, optional: true },
              { label: "Date of birth", value: formatDateOnly(data.birthDate, { month: "long", day: "numeric", year: "numeric" }), mono: true },
              { label: "Gender", value: labelFor(gender, data.gender) },
              { label: "Citizenship", value: data.citizenship },
              { label: "Civil status", value: data.civilStatus },
            ]}
          />
          <ProfileSection title="Contact details" icon={Mail} rows={[
            { label: "Address", value: data.address, fullWidth: true },
            { label: "Mobile number", value: data.phoneNumber, mono: true },
          ]} />
          <ProfileSection title="Student details" icon={GraduationCap} rows={[
            { label: "Learner Reference Number", value: data.lrn, mono: true, optional: true },
            ...(data.studentNumber && data.studentNumber !== "N/A"
              ? [{
                  label: "Student number",
                  value: data.studentNumber,
                  mono: true,
                }]
              : []),
            { label: "Year level", value: labelFor(yearLevel, data.yearLevel) },
            { label: "Course", value: labelFor(course, data.course) },
          ]} />
        </CardContent>
      </Card>
    </div>
  );
}
