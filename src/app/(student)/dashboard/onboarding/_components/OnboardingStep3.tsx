"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { OnboardingFormApi } from "../OnboardingForm";
import { course, gender, yearLevel } from "../data";
import { normalizedCitizenship } from "../types";

interface Props {
  email: string;
  form: OnboardingFormApi;
  onEdit: (step: number) => void;
}

export function OnboardingStep3({ form, email, onEdit }: Props) {
  const values = form.state.values;
  const sections = [
    {
      title: "Personal Information",
      step: 1,
      rows: [
        ["First name", values.firstName],
        ["Middle name", values.middleName],
        ["Last name", values.lastName],
        ["Nickname", values.nickname],
        ["Date of birth", values.birthDate],
        ["Gender", gender.find((g) => g.value === values.gender)?.name],
        [
          "Citizenship",
          normalizedCitizenship(values.citizenship, values.otherCitizenship),
        ],
        ["Civil status", values.civilStatus],
      ],
    },
    {
      title: "Contact details",
      step: 1,
      rows: [
        ["Address", values.address],
        ["Mobile number", values.phoneNumber],
        ["Email", email],
      ],
    },
    {
      title: "Student details",
      step: 2,
      rows: [
        ["LRN", values.lrn],
        ["Student number", values.studentNumber],
        ["Course", course.find((c) => c.value === values.course)?.name],
        [
          "Year level",
          yearLevel.find((y) => y.value === values.yearLevel)?.name,
        ],
      ],
    },
  ];
  return (
    <Card>
      <CardHeader className="border-b border-border/70 pb-4">
        <CardTitle as="h2">Review your profile</CardTitle>
        <CardDescription>
          Check your details before saving your student profile.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-7 pt-2">
        {sections.map((section) => (
          <section key={section.title}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-x-2 border-b pb-2.5">
              <h2 className="text-base font-semibold">
                {section.title}
              </h2>
              <Button
                variant="link"
                size="sm"
                aria-label={`Edit ${section.title.toLowerCase()}`}
                onClick={() => onEdit(section.step)}
              >
                Edit
              </Button>
            </div>
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {section.rows.map(([label, value]) => (
                <div key={label} className="text-sm">
                  <dt className="text-xs leading-5 text-muted-foreground">
                    {label}
                  </dt>
                  <dd
                    className={cn(
                      "mt-0.5 wrap-anywhere text-sm font-medium text-foreground",
                      label !== "Email" && value?.trim() && "uppercase",
                      !value?.trim() && "font-normal text-muted-foreground",
                    )}
                  >
                    {value?.trim() || "Not provided"}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </CardContent>
      <CardFooter className="justify-end gap-2.5 bg-muted/25">
        <Button variant="outline" onClick={() => onEdit(2)}>
          Back
        </Button>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(saving) => (
            <Button disabled={saving} onClick={() => form.handleSubmit()}>
              {saving ? "Saving…" : "Save profile"}
            </Button>
          )}
        </form.Subscribe>
      </CardFooter>
    </Card>
  );
}
