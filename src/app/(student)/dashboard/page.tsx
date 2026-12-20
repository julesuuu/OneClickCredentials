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
      <Card className="@container py-5">
        <CardContent className="flex flex-col items-center gap-4 text-center @xl:flex-row @xl:gap-5 @xl:px-6 @xl:text-left">
          <ProfileAvatar image={data.image} name={data.fullName} />

          <div className="flex w-full min-w-0 flex-col items-center gap-1 @xl:flex-1 @xl:items-start">
            <h1 className="wrap-anywhere text-xl font-semibold tracking-tight text-foreground">{data.fullName}</h1>
            <p className="wrap-anywhere text-sm text-muted-foreground">
              {data.email}
            </p>
            {data.studentNumber && data.studentNumber !== "N/A" && (
              <Badge variant="secondary" className="mt-1 max-w-full rounded-md border-border px-2 py-1 text-xs font-medium whitespace-normal tabular-nums wrap-anywhere">
                Student no. {data.studentNumber}
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-2 @xl:justify-end">
            <Button asChild className="min-h-11 sm:min-h-9">
              <Link href="/dashboard/requests/new">Request</Link>
            </Button>
            <Button asChild variant="outline" className="min-h-11 sm:min-h-9">
              <Link href="/dashboard/transactions">Transactions</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="@container py-5">
        <CardContent className="flex flex-col gap-7 @lg:px-6">
          <ProfileSection
            title="Personal Information"
            icon={User}
            action={
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="shrink-0 text-sm text-primary-text hover:bg-accent hover:text-primary-text"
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
