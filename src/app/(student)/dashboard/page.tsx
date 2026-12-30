import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap, Mail, Pencil, User } from "lucide-react";
import { getProfile } from "./profile/actions";
import { ProfileSection } from "@/components/dashboard/profile-section";
import { ProfileAvatar } from "@/components/dashboard/profile-avatar";
import { InstallPrompt } from "@/components/install-prompt";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateOnly } from "@/lib/appointment-rules";
import { course, gender, yearLevel } from "./onboarding/data";

export const metadata: Metadata = { title: "Dashboard" };

function DashboardLoading() {
  return (
    <div role="status" className="mx-auto w-full max-w-3xl space-y-5">
      <span className="sr-only">Loading dashboard</span>
      <div className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
        <div className="flex flex-col items-center gap-4 border-b border-border/70 pb-6 text-center sm:flex-row sm:text-left">
          <Skeleton className="size-16 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col items-center gap-2 sm:items-start">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-4 w-40 max-w-full" />
            <Skeleton className="h-5 w-32" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-11 w-28 sm:h-9" />
            <Skeleton className="h-11 w-28 sm:h-9" />
          </div>
        </div>
        <div className="pt-4">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="mt-3 h-20 w-full rounded-lg" />
        </div>
      </div>
      <div className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
        {[0, 1, 2].map((section) => (
          <div key={section} className={section ? "mt-7" : ""}>
            <Skeleton className="h-4 w-36" />
            <div className={`mt-3 grid gap-4 ${section === 0 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
              {Array.from({ length: section === 0 ? 6 : 3 }, (_, index) => (
                <div key={index} className="flex flex-col gap-2">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-4 w-36 max-w-full" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function labelFor(options: { value: string; name: string }[], value: string): string {
  return options.find((option) => option.value === value)?.name ?? "Not provided";
}

async function DashboardContent() {
  const profileResult = await getProfile();

  if (profileResult.status === "unauthorized") {
    return (
      <Card className="mx-auto w-full max-w-3xl">
        <CardContent className="py-12 text-center">
          <h1 className="mb-2 text-xl font-semibold">Sign in required</h1>
          <p className="text-sm text-muted-foreground">Sign in again to view your dashboard.</p>
          <Button className="mt-4" asChild>
            <Link href="/auth/sign-in">Sign in</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (profileResult.status === "incomplete") {
    return (
      <Card className="mx-auto w-full max-w-3xl">
        <CardContent className="py-12 text-center">
          <h1 className="mb-2 text-xl font-semibold">Complete your profile</h1>
          <InstallPrompt />
          <p className="text-sm text-muted-foreground">
            Finish the required information before requesting credentials.
          </p>
          <Button className="mt-4" asChild>
            <Link href="/dashboard/onboarding">Complete Profile</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const data = profileResult.data;
  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <InstallPrompt />
      <Card className="@container py-5">
        <CardContent className="flex flex-col items-center gap-4 text-center @xl:flex-row @xl:gap-5 @xl:px-6 @xl:text-left">
          <ProfileAvatar image={data.image} name={data.fullName} provider={data.photoProvider} />

          <div className="flex w-full min-w-0 flex-col items-center gap-1 @xl:flex-1 @xl:items-start">
            <h1 className="wrap-anywhere text-xl font-semibold tracking-tight text-foreground">
              {data.fullName}
            </h1>
            <p className="wrap-anywhere text-sm text-muted-foreground">{data.email}</p>
            {data.studentNumber && data.studentNumber !== "N/A" && (
              <Badge
                variant="secondary"
                className="mt-1 max-w-full rounded-md border-border px-2 py-1 font-mono text-xs font-medium whitespace-normal tabular-nums wrap-anywhere"
              >
                Student no. {data.studentNumber}
              </Badge>
            )}
          </div>

          <div className="flex w-full flex-col gap-2 @xl:w-auto @xl:flex-row @xl:justify-end">
            <Button asChild className="min-h-11 w-full @xl:w-auto sm:min-h-9">
              <Link href="/dashboard/requests/new">Request documents</Link>
            </Button>
            <Button asChild variant="outline" className="min-h-11 w-full @xl:w-auto sm:min-h-9">
              <Link href="/dashboard/transactions">Track requests</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="@container py-5">
        <CardContent className="flex flex-col gap-7 @lg:px-6">
          <ProfileSection
            title="Personal information"
            icon={User}
            action={
              <Button asChild variant="ghost" size="icon" className="size-11 shrink-0 sm:size-9">
                <Link href="/dashboard/profile" aria-label="Edit profile" title="Edit profile">
                  <Pencil aria-hidden="true" className="size-4" />
                </Link>
              </Button>
            }
            rows={[
              { label: "First name", value: data.firstName },
              { label: "Middle name", value: data.middleName, optional: true },
              { label: "Last name", value: data.lastName },
              { label: "Nickname", value: data.nickname, optional: true },
              {
                label: "Date of birth",
                value: formatDateOnly(data.birthDate, {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                }),
                mono: true,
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
              { label: "Address", value: data.address },
              { label: "Mobile number", value: data.phoneNumber, mono: true },
            ]}
          />
          <ProfileSection
            title="Student details"
            icon={GraduationCap}
            rows={[
              {
                label: "Student number",
                value: data.studentNumber === "N/A" ? null : data.studentNumber,
                mono: true,
              },
              {
                label: "Learner Reference Number (LRN)",
                value: data.lrn === "N/A" ? null : data.lrn,
                mono: true,
              },
              { label: "Year level", value: labelFor(yearLevel, data.yearLevel) },
              { label: "Course", value: labelFor(course, data.course) },
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent />
    </Suspense>
  );
}
