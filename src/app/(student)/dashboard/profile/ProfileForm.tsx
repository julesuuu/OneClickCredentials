"use client";

import { useForm } from "@tanstack/react-form";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ProfileAvatar } from "@/components/dashboard/profile-avatar";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { PersonalContactFields } from "../onboarding/_components/OnboardingStep1";
import { StudentFields } from "../onboarding/_components/OnboardingStep2";
import { civilStatuses, profileUpdateSchema } from "../onboarding/types";
import type { ProfileData } from "./actions";
import { updateProfile } from "./actions";

interface ProfileFormProps {
  initialData: ProfileData;
}

function CancelProfileEdit({ saving, unchanged }: { saving: boolean; unchanged: boolean }) {
  const router = useRouter();
  const returnToDashboard = () => router.push("/dashboard");
  useEffect(() => {
    if (unchanged) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unchanged]);

  const cancel = (
    <Button
      type="button"
      variant="outline"
      className="min-h-11 sm:min-h-9"
      disabled={saving}
      onClick={unchanged ? returnToDashboard : undefined}
    >
      Cancel
    </Button>
  );
  if (unchanged) return cancel;
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{cancel}</AlertDialogTrigger>
      <AlertDialogContent className="grid-cols-1 wrap-anywhere">
        <AlertDialogHeader>
          <AlertDialogTitle>Discard profile changes?</AlertDialogTitle>
          <AlertDialogDescription>
            You’ll lose your unsaved edits and return to the dashboard.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mx-0 flex-wrap px-0 *:h-auto *:max-w-full *:whitespace-normal">
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={returnToDashboard}>
            Discard changes
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function ProfileForm({ initialData }: ProfileFormProps) {
  const router = useRouter();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const pendingFocus = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!pendingFocus.current) return;
    document.getElementById(pendingFocus.current)?.focus();
    pendingFocus.current = undefined;
  }, [fieldErrors]);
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
      birthDate: initialData.birthDate,
      gender: initialData.gender,
      phoneNumber: initialData.phoneNumber,
      course: initialData.course,
      yearLevel: initialData.yearLevel,
      lrn: initialData.lrn ?? "",
      studentNumber:
        initialData.studentNumber === "N/A" ? "" : initialData.studentNumber,
    },
    listeners: {
      onChange: ({ formApi }) => {
        const fields = Object.keys(fieldErrors);
        if (!fields.length) return;
        const result = profileUpdateSchema.safeParse(formApi.state.values);
        const invalid = new Set(result.error?.issues.map((issue) => String(issue.path[0])));
        if (fields.some((key) => !invalid.has(key))) {
          setFieldErrors((previous) =>
            Object.fromEntries(Object.entries(previous).filter(([key]) => invalid.has(key))),
          );
        }
      },
    },
    onSubmit: async ({ value }) => {
      setFieldErrors({});
      try {
        const result = await updateProfile(value);
        if (!result.success) {
          if ("fieldErrors" in result && result.fieldErrors) {
            pendingFocus.current = Object.keys(result.fieldErrors)[0];
            setFieldErrors(result.fieldErrors);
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
      className="@container/profile wrap-anywhere"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <Card>
        <CardContent className="border-b border-border/70 pt-2 pb-6 @max-xs/profile:px-1">
          <div className="flex flex-col items-center gap-4 @lg/profile:flex-row @lg/profile:gap-5">
            <ProfileAvatar
              image={initialData.image}
              name={initialData.fullName}
              uploadsEnabled={initialData.photoUploadsEnabled}
            />
            <div className="w-full min-w-0 text-center @lg/profile:flex-1 @lg/profile:text-left">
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
                    className="mt-1.5 h-auto max-w-full wrap-anywhere whitespace-normal font-mono text-xs uppercase tabular-nums"
                  >
                    Student no. {initialData.studentNumber}
                  </Badge>
                )}
            </div>
          </div>
        </CardContent>
        <CardContent className="student-profile-fields flex flex-col gap-7 pt-2 pb-4 @max-xs/profile:px-1">
          {Object.keys(fieldErrors).length > 0 && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm"
            >
              <p className="font-medium text-foreground">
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
          <PersonalContactFields form={form} errors={fieldErrors} email={initialData.email} />
          <StudentFields form={form} identifiersReadOnly errors={fieldErrors} />
        </CardContent>
        <form.Subscribe
          selector={(state) =>
            [state.isDefaultValue, state.isSubmitting] as const
          }
        >
          {([unchanged, saving]) => (
            <CardFooter className="flex-wrap justify-end gap-2.5 bg-muted/25 @max-xs/profile:px-1 *:h-auto *:max-w-full *:whitespace-normal *:wrap-anywhere">
              <CancelProfileEdit saving={saving} unchanged={unchanged} />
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
