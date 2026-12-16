import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap, Mail, User, ArrowRight } from "lucide-react";
import { getProfile } from "./profile/actions";
import { getMyDocumentRequests } from "./requests/actions";
import { ProfileSection } from "@/components/dashboard/profile-section";
import { ProfileAvatar } from "@/components/dashboard/profile-avatar";
import { RequestStatusBadge } from "@/components/dashboard/request-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateOnly } from "@/lib/appointment-rules";
import { summarizeDocuments } from "@/lib/request-documents";
import { course, gender, yearLevel } from "./onboarding/data";

export const metadata: Metadata = { title: "Dashboard" };

function labelFor(
  options: { value: string; name: string }[],
  value: string,
): string {
  return options.find((option) => option.value === value)?.name ?? "Not provided";
}

export default async function DashboardPage() {
  const [profileResult, requests] = await Promise.all([
    getProfile(),
    getMyDocumentRequests(),
  ]);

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
  const activeRequests = requests.filter((request) => !["Completed", "Rejected", "Cancelled"].includes(request.status));
  const featuredRequest = [...activeRequests].sort((a, b) => {
    const rank = { Ready: 0, Processing: 1, Pending: 2 };
    return (rank[a.status as keyof typeof rank] ?? 3) - (rank[b.status as keyof typeof rank] ?? 3);
  })[0];

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <Card>
        <CardContent className="flex flex-col items-center gap-4 border-b border-border/70 pt-2 pb-6 text-center sm:flex-row sm:flex-wrap sm:items-center sm:gap-5 sm:text-left">
          <ProfileAvatar image={data.image} name={data.fullName} />

          <div className="flex w-full min-w-0 flex-col items-center gap-1 sm:flex-1 sm:items-start">
            <h1 className="wrap-anywhere text-xl font-semibold tracking-tight text-foreground">Dashboard</h1>
            <p className="wrap-anywhere text-sm font-medium text-foreground">{data.fullName}</p>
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
              <Link href="/dashboard/profile">Edit profile</Link>
            </Button>
          </div>
        </CardContent>

        <CardContent className="pt-4 pb-4">
          <div className="flex items-center justify-between gap-3 border-b border-border/70 pb-3">
            <h2 className="text-sm font-semibold">Request status</h2>
            <Button asChild variant="ghost" size="sm" className="min-h-11 sm:min-h-9">
              <Link href="/dashboard/transactions">View transactions <ArrowRight className="size-3.5" /></Link>
            </Button>
          </div>
          {featuredRequest ? (
            <Link href={`/dashboard/requests/${featuredRequest.id}`} className="mt-3 flex flex-col gap-3 rounded-lg border border-border/70 p-3 outline-none hover:bg-muted/40 focus-visible:ring-[3px] focus-visible:ring-ring sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="wrap-anywhere text-sm font-medium">{summarizeDocuments(featuredRequest.items.map((item) => item.documentType.name))}</p>
                <p className="mt-1 font-mono text-xs tabular-nums text-muted-foreground">
                  {featuredRequest.referenceNumber} · Submitted {formatDateOnly(featuredRequest.createdAt, { month: "short", day: "numeric", year: "numeric" })}
                </p>
              </div>
              <RequestStatusBadge status={featuredRequest.status} />
            </Link>
          ) : (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-border/70 p-3">
              <div>
                <p className="text-sm font-medium">No active requests</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Create a request to start tracking it here.</p>
              </div>
              <Button asChild variant="outline" className="min-h-11 shrink-0 sm:min-h-9"><Link href="/dashboard/requests/new">Start</Link></Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-7 pt-5 pb-5">
          <ProfileSection
            title="Personal Information"
            icon={User}
            columns={3}
            rows={[
              { label: "First name", value: data.firstName },
              { label: "Middle name", value: data.middleName },
              { label: "Last name", value: data.lastName },
              { label: "Nickname", value: data.nickname },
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
            { label: "Learner Reference Number", value: data.lrn, mono: true },
            { label: "Year level", value: labelFor(yearLevel, data.yearLevel) },
            { label: "Course", value: labelFor(course, data.course) },
          ]} />
        </CardContent>
      </Card>
    </div>
  );
}
