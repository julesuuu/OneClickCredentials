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

interface Props {
  form: OnboardingFormApi;
  onEdit: (step: number) => void;
}

export function OnboardingStep3({ form, onEdit }: Props) {
  const values = form.state.values;
  const sections = [
    {
      title: "Applicant information",
      step: 1,
      rows: [
        ["First name", values.firstName],
        ["Middle name", values.middleName],
        ["Last name", values.lastName],
        ["Nickname", values.nickname],
        ["Date of birth", values.birthDate],
        ["Gender", gender.find((g) => g.value === values.gender)?.name],
        ["Citizenship", values.citizenship],
        ["Civil status", values.civilStatus],
      ],
    },
    {
      title: "Contact details",
      step: 1,
      rows: [
        ["Address", values.address],
        ["Mobile number", values.phoneNumber],
        ["Email", values.contactEmail],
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
      <CardHeader>
        <CardTitle>Review your profile</CardTitle>
        <CardDescription>
          Check your details before saving your student profile.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-8">
        {sections.map((section) => (
          <section key={section.title}>
            <div className="mb-3 flex items-center justify-between border-b">
              <h2 className="font-semibold">{section.title}</h2>
              <Button
                variant="link"
                aria-label={`Edit ${section.title.toLowerCase()}`}
                onClick={() => onEdit(section.step)}
              >
                Edit
              </Button>
            </div>
            <dl className="grid gap-3 sm:grid-cols-2">
              {section.rows.map(([label, value]) => (
                <div key={label} className="text-sm">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd
                    className={cn(
                      "wrap-anywhere font-medium uppercase",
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
      <CardFooter className="justify-center gap-3">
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
