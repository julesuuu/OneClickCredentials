"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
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
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { OnboardingFormApi } from "../OnboardingForm";
import { gender } from "../data";
import {
  civilStatuses,
  OTHER_CITIZENSHIP,
  step1Schema,
  type Step1Values,
} from "../types";
import { CitizenshipPicker } from "./citizenship-picker";
import { fieldFeedback, type FieldErrors } from "./field-feedback";

interface Props {
  email: string;
  form: OnboardingFormApi;
  onNext: () => void;
}

export function OnboardingStep1({ form, email, onNext }: Props) {
  const [showErrors, setShowErrors] = useState(false);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const result = step1Schema.safeParse(form.state.values);
        if (result.success) onNext();
        else {
          setShowErrors(true);
          document
            .getElementById(String(result.error.issues[0].path[0]))
            ?.focus();
        }
      }}
    >
      <Card>
        <CardHeader className="border-b border-border/70 pb-4">
          <CardTitle as="h2">Personal and contact details</CardTitle>
          <CardDescription>
            Enter your name as it appears on your school record. All fields are
            required unless marked optional.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-7 pt-2">
          <PersonalContactFields form={form} email={email} onboarding />
          {showErrors && (
            <form.Subscribe
              selector={(state) =>
                step1Schema.safeParse(state.values).error?.issues[0]?.message
              }
            >
              {(message) =>
                message && (
                  <p role="alert" className="text-sm text-destructive">
                    {message}
                  </p>
                )
              }
            </form.Subscribe>
          )}
        </CardContent>
        <CardFooter className="justify-end gap-2.5 bg-muted/25">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              form.reset();
              setShowErrors(false);
            }}
          >
            Reset
          </Button>
          <Button type="submit">Continue</Button>
        </CardFooter>
      </Card>
    </form>
  );
}

export function PersonalContactFields({
  form,
  errors,
  email,
  onboarding,
}: {
  form: OnboardingFormApi;
  errors?: FieldErrors;
  email: string;
  onboarding?: boolean;
}) {
  const citizenship = fieldFeedback("citizenship", errors);
  const other = fieldFeedback("otherCitizenship", errors);
  function input(
    name: keyof Step1Values,
    label: string,
    type = "text",
    autoComplete?: string,
  ) {
    const feedback = fieldFeedback(name, errors);
    return (
      <form.Field name={name}>
        {(field) => (
          <Field className="min-w-0">
            <FieldLabel htmlFor={name}>{label}</FieldLabel>
            <Input
              {...feedback.attributes}
              className={type === "text" ? "uppercase" : undefined}
              id={name}
              type={type}
              required={name !== "nickname" && name !== "middleName"}
              autoComplete={autoComplete}
              value={field.state.value}
              onChange={(event) => field.handleChange(event.target.value)}
            />
            {feedback.message}
          </Field>
        )}
      </form.Field>
    );
  }

  function select(
    name: "gender" | "civilStatus",
    label: string,
    options: typeof gender,
  ) {
    const feedback = fieldFeedback(name, errors);
    return (
      <form.Field name={name}>
        {(field) => (
          <Field>
            <FieldLabel htmlFor={name}>{label}</FieldLabel>
            <Select
              required
              value={field.state.value}
              onValueChange={field.handleChange}
            >
              <SelectTrigger {...feedback.attributes} id={name} className="w-full uppercase">
                <SelectValue placeholder={`Select ${label.toLowerCase()}`} />
              </SelectTrigger>
              <SelectContent className="uppercase">
                <SelectGroup>
                  {options.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            {feedback.message}
          </Field>
        )}
      </form.Field>
    );
  }

  return (
    <>
      <FieldSet className="min-w-0">
        <FieldLegend>Personal Information</FieldLegend>
        <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {input("firstName", "First name", "text", "given-name")}
          {input("middleName", "Middle name (optional)", "text", "additional-name")}
          {input("lastName", "Last name", "text", "family-name")}
          {input("nickname", "Nickname (optional)", "text", "nickname")}
          {input("birthDate", "Date of birth", "date", "bday")}
          {select("gender", "Gender", gender)}
          <form.Field name="citizenship">
            {(field) => (
              <Field>
                <FieldLabel htmlFor="citizenship">Citizenship</FieldLabel>
                <CitizenshipPicker
                  {...citizenship.attributes}
                  id="citizenship"
                  value={field.state.value}
                  onValueChange={(value) => {
                    field.handleChange(value);
                    if (value !== OTHER_CITIZENSHIP) {
                      form.setFieldValue("otherCitizenship", "");
                    }
                  }}
                />
                {citizenship.message}
              </Field>
            )}
          </form.Field>
          <form.Subscribe
            selector={(state) =>
              state.values.citizenship === OTHER_CITIZENSHIP
            }
          >
            {(showOtherCitizenship) =>
              showOtherCitizenship && (
                <form.Field name="otherCitizenship">
                  {(field) => (
                    <Field>
                      <FieldLabel htmlFor="otherCitizenship">
                        Specify citizenship
                      </FieldLabel>
                      <Input
                        {...other.attributes}
                        id="otherCitizenship"
                        required
                        autoComplete="country-name"
                        value={field.state.value}
                        onChange={(event) =>
                          field.handleChange(event.target.value)
                        }
                      />
                      {other.message}
                    </Field>
                  )}
                </form.Field>
              )
            }
          </form.Subscribe>
          {select(
            "civilStatus",
            "Civil status",
            civilStatuses.map((value) => ({ value, name: value })),
          )}
        </FieldGroup>
      </FieldSet>
      <FieldSet>
        <FieldLegend>Contact details</FieldLegend>
        {input("address", "Address", "text", "street-address")}
        <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {input("phoneNumber", "Mobile number", "tel", "tel-national")}
          <Field className="min-w-0">
            <FieldLabel htmlFor="account-email">Account email</FieldLabel>
            <Input id="account-email" value={email} readOnly aria-describedby="email-help" />
            <p id="email-help" className="text-sm text-muted-foreground">
              We send updates to your verified account email.{" "}
              {onboarding ? (
                "You can manage it in Security after setup."
              ) : (
                <Link href="/dashboard/security" className="underline underline-offset-4">
                  Manage email in Security
                </Link>
              )}
            </p>
          </Field>
        </FieldGroup>
      </FieldSet>
    </>
  );
}
