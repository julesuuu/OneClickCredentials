"use client";

import { course, yearLevel } from "../data";
import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { step2Schema } from "../types";
import { fieldFeedback, type FieldErrors } from "./field-feedback";

import type { OnboardingFormApi } from "../OnboardingForm";

interface OnboardingStep2Props {
  form: OnboardingFormApi;
  onNext: () => void;
  onBack: () => void;
}

export const OnboardingStep2 = ({
  form,
  onNext,
  onBack,
}: OnboardingStep2Props) => {
  const [showErrors, setShowErrors] = useState(false);
  const handleNext = () => {
    const result = step2Schema.safeParse(form.state.values);

    if (result.success) {
      onNext();
    } else {
      setShowErrors(true);
      document.getElementById(String(result.error.issues[0].path[0]))?.focus();
    }
  };

  return (
    <Card>
      <CardHeader className="border-b border-border/70 pb-4">
        <CardTitle as="h2">Student details</CardTitle>
        <CardDescription>
          Select your year level and course. Add your school identifiers if
          available.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-2">
        <StudentFields form={form} />
      </CardContent>

      {showErrors && (
        <form.Subscribe
          selector={(state) =>
            step2Schema.safeParse(state.values).error?.issues[0]?.message
          }
        >
          {(message) =>
            message && (
              <p role="alert" className="px-4 text-sm text-destructive">
                {message}
              </p>
            )
          }
        </form.Subscribe>
      )}
      <CardFooter className="justify-end gap-2.5 bg-muted/25">
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button onClick={handleNext}>Continue</Button>
      </CardFooter>
    </Card>
  );
};

export function StudentFields({
  form,
  errors,
  identifiersReadOnly = false,
}: {
  form: OnboardingFormApi;
  identifiersReadOnly?: boolean;
  errors?: FieldErrors;
}) {
  const yearFeedback = fieldFeedback("yearLevel", errors);
  const courseFeedback = fieldFeedback("course", errors);
  return (
    <FieldSet className="min-w-0">
      {identifiersReadOnly && <FieldLegend>Student details</FieldLegend>}
      <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <form.Field
          name="lrn"
          validators={{
            onChange: ({ value }: { value: string }) => {
              const res = step2Schema.shape.lrn.safeParse(value);
              return res.success ? undefined : res.error.issues[0].message;
            },
          }}
        >
          {(field) => (
            <Field>
              <FieldLabel htmlFor={field.name}>
                Learner Reference Number (optional)
              </FieldLabel>
              <Input
                className="uppercase"
                readOnly={identifiersReadOnly}
                placeholder={identifiersReadOnly ? "Not provided" : undefined}
                id={field.name}
                aria-describedby={identifiersReadOnly ? undefined : "lrn-description"}
                aria-invalid={!identifiersReadOnly && field.state.meta.errors.length > 0}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              {!identifiersReadOnly && (
                <FieldDescription id="lrn-description">
                  {field.state.meta.errors.length ? (
                    <span className="text-destructive">
                      {field.state.meta.errors}
                    </span>
                  ) : (
                    "Must be a 12-digit number."
                  )}
                </FieldDescription>
              )}
            </Field>
          )}
        </form.Field>

        <form.Field name="studentNumber">
          {(field) => (
            <Field>
              <FieldLabel htmlFor={field.name}>
                Student number (optional)
              </FieldLabel>
              <Input
                className="uppercase"
                readOnly={identifiersReadOnly}
                placeholder={identifiersReadOnly ? "Not provided" : undefined}
                id={field.name}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              {!identifiersReadOnly && (
                <FieldDescription>
                  Use the number on your student record.
                </FieldDescription>
              )}
            </Field>
          )}
        </form.Field>

        <form.Field name="yearLevel">
          {(field) => (
            <Field>
              <FieldLabel htmlFor={field.name}>Year Level</FieldLabel>
              <Select
                required
                value={field.state.value}
                onValueChange={field.handleChange}
              >
                <SelectTrigger
                  {...yearFeedback.attributes}
                  id={field.name}
                  className="w-full min-w-0 uppercase"
                >
                  <SelectValue placeholder="Select Year Level" />
                </SelectTrigger>
                <SelectContent className="uppercase">
                  <SelectGroup>
                    <SelectLabel>Year Level</SelectLabel>
                    {yearLevel.map((y) => (
                      <SelectItem key={y.value} value={y.value}>
                        {y.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {yearFeedback.message}
            </Field>
          )}
        </form.Field>

        <form.Field name="course">
          {(field) => (
            <Field className="min-w-0">
              <FieldLabel htmlFor={field.name}>Course</FieldLabel>
              <Select
                required
                value={field.state.value}
                onValueChange={field.handleChange}
              >
                <SelectTrigger
                  {...courseFeedback.attributes}
                  id={field.name}
                  className="min-h-8 w-full min-w-0 text-left whitespace-normal uppercase data-[size=default]:h-auto *:data-[slot=select-value]:line-clamp-none"
                >
                  <SelectValue placeholder="Select Course" />
                </SelectTrigger>
                <SelectContent
                  position="popper"
                  className="w-(--radix-select-trigger-width) uppercase"
                >
                  <SelectGroup>
                    <SelectLabel>Course</SelectLabel>
                    {course.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {courseFeedback.message}
            </Field>
          )}
        </form.Field>
      </FieldGroup>
    </FieldSet>
  );
}
