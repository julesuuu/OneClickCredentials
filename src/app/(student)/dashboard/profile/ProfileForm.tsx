"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ProfileAvatar } from "@/components/dashboard/profile-avatar";
import { Button } from "@/components/ui/button";
import { useForm } from "@tanstack/react-form";
import { PersonalContactFields } from "../onboarding/_components/OnboardingStep1";
import { StudentFields } from "../onboarding/_components/OnboardingStep2";
import { civilStatuses } from "../onboarding/types";
import type { ProfileData } from "./actions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { toast } from "sonner";
import { updateProfile } from "./actions";

interface ProfileFormProps {
  initialData: ProfileData;
}

export function ProfileForm({ initialData }: ProfileFormProps) {
  const router = useRouter();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const form = useForm({
    defaultValues: {
      firstName: initialData.firstName ?? "",
      middleName: initialData.middleName ?? "",
      lastName: initialData.lastName ?? "",
      nickname: initialData.nickname ?? "",
      civilStatus: String(
        civilStatuses.find(
          (status) =>
            status.toUpperCase() === initialData.civilStatus?.toUpperCase(),
        ) ?? "",
      ),
      citizenship: initialData.citizenship ?? "",
      otherCitizenship: "",
      address: initialData.address ?? "",
      contactEmail: initialData.email,
      birthDate: initialData.birthDate,
      gender: initialData.gender,
      phoneNumber: initialData.phoneNumber,
      course: initialData.course,
      yearLevel: initialData.yearLevel,
      lrn: initialData.lrn ?? "",
      studentNumber:
        initialData.studentNumber === "N/A" ? "" : initialData.studentNumber,
    },
    onSubmit: async ({ value }) => {
      setFieldErrors({});
      try {
        const result = await updateProfile(value);
        if (!result.success) {
          if ("fieldErrors" in result && result.fieldErrors) {
            setFieldErrors(result.fieldErrors);
            const firstInvalidField = Object.keys(result.fieldErrors)[0];
            document.getElementById(firstInvalidField)?.focus();
            return;
          }
          toast.error(result.error ?? "Failed to update profile");
          return;
        }
        setFieldErrors({});
        toast.success("Profile updated successfully");
        router.push("/dashboard");
      } catch {
        toast.error("Unable to save your profile. Please try again.");
      }
    },
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <Card>
        <CardContent className="border-b border-border/70 pt-2 pb-6">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-5">
            <ProfileAvatar image={initialData.image} name={initialData.fullName} />
            <div className="w-full min-w-0 text-center sm:flex-1 sm:text-left">
              <p className="wrap-anywhere text-lg font-semibold tracking-tight">
                {initialData.fullName}
              </p>
              <p className="wrap-anywhere text-sm text-muted-foreground">
                {initialData.email}
              </p>
              {initialData.studentNumber &&
                initialData.studentNumber !== "N/A" && (
                  <Badge
                    variant="secondary"
                    className="mt-1.5 font-mono text-xs uppercase tabular-nums"
                  >
                    Student no. {initialData.studentNumber}
                  </Badge>
                )}
            </div>
          </div>
        </CardContent>
        <CardContent className="student-profile-fields flex flex-col gap-7 pt-2 pb-4">
          {Object.keys(fieldErrors).length > 0 && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm"
            >
              <p className="font-medium text-destructive">
                Review these profile fields:
              </p>
              <ul className="mt-2 list-inside list-disc space-y-1">
                {Object.entries(fieldErrors).map(([field, messages]) => (
                  <li key={field}>
                    <a
                      href={`#${field}`}
                      className="underline underline-offset-4 focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                    >
                      {field
                        .replace(/([A-Z])/g, " $1")
                        .replace(/^./, (char) => char.toUpperCase())}
                      :{" "}
                      {messages.join(", ")}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!initialData.firstName && (
            <p className="text-sm text-muted-foreground">
              Your earlier record lists your name as {initialData.fullName}.
              Enter it in the separate name fields below.
            </p>
          )}
          <PersonalContactFields form={form} />
          <StudentFields form={form} identifiersReadOnly />
        </CardContent>
        <form.Subscribe
          selector={(state) =>
            [state.isDefaultValue, state.isSubmitting] as const
          }
        >
          {([unchanged, saving]) => (
            <CardFooter className="justify-end gap-2.5 bg-muted/25">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 sm:min-h-9"
                disabled={saving}
                onClick={() => router.push("/dashboard")}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="min-h-11 sm:min-h-9"
                disabled={unchanged || saving}
              >
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </CardFooter>
          )}
        </form.Subscribe>
      </Card>
    </form>
  );
}
