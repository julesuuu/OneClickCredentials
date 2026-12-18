"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "@tanstack/react-form";
import { OnboardingStep1 } from "./_components/OnboardingStep1";
import { OnboardingStep2 } from "./_components/OnboardingStep2";
import { OnboardingStep3 } from "./_components/OnboardingStep3";
import { submitOnboardingAction } from "./actions";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const steps = ["Personal", "Student", "Review"];

function useOnboardingForm(
  email: string,
  onServerError: (message: string) => void,
  onServerErrorField: (field: string) => void,
) {
  const router = useRouter();

  return useForm({
    defaultValues: {
      firstName: "",
      middleName: "",
      lastName: "",
      nickname: "",
      citizenship: "",
      otherCitizenship: "",
      civilStatus: "",
      address: "",
      contactEmail: email,
      gender: "",
      birthDate: "",
      phoneNumber: "",
      lrn: "",
      studentNumber: "",
      course: "",
      yearLevel: "",
    },
    onSubmit: async ({ value }) => {
      const result = await submitOnboardingAction(value);
      if (result.success) {
        onServerError("");
        toast.success("Your student profile is ready.");
        router.push("/dashboard");
      } else {
        const message = result.error || "Failed to submit onboarding.";
        onServerError(message);
        if ("field" in result && result.field) {
          onServerErrorField(result.field);
        }
        toast.error(message);
      }
    },
  });
}

export type OnboardingFormApi = ReturnType<typeof useOnboardingForm>;

export function OnboardingForm({ email }: { email: string }) {
  const [currentStep, setCurrentStep] = React.useState(1);
  const [serverError, setServerError] = React.useState("");
  const [serverErrorField, setServerErrorField] = React.useState("");
  const heading = React.useRef<HTMLHeadingElement>(null);
  const form = useOnboardingForm(email, setServerError, (field) => {
    setCurrentStep(2);
    setServerErrorField(field);
  });
  React.useEffect(() => {
    if (!serverErrorField) return;
    document.getElementById(serverErrorField)?.focus();
    setServerErrorField("");
  }, [currentStep, serverErrorField]);
  const goToStep = (step: number) => {
    setServerError("");
    setServerErrorField("");
    setCurrentStep(step);
    heading.current?.focus();
  };
  const nextStep = () => goToStep(currentStep + 1);
  const prevStep = () => goToStep(currentStep - 1);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 py-2 sm:py-4 [&_legend]:mb-3 [&_legend]:w-full [&_legend]:border-b [&_legend]:border-border/70 [&_legend]:pb-2 [&_legend]:text-xs [&_legend]:font-semibold [&_legend]:tracking-wider [&_legend]:uppercase [&_legend]:text-muted-foreground [&_input]:min-h-10 [&_[role=combobox]]:min-h-10 [&_[data-slot=card-footer]_button]:min-h-10">
      <header className="space-y-4">
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-2xl font-bold tracking-tight outline-none sm:text-3xl"
        >
          Set up your student profile
        </h1>
        <p aria-live="polite" className="sr-only">
          Step {currentStep} of 3: {steps[currentStep - 1]}
        </p>
        <ol
          aria-label="Profile setup progress"
          className="grid grid-cols-3 gap-2.5"
        >
          {steps.map((label, index) => {
            const done = index + 1 < currentStep;
            const active = index + 1 === currentStep;
            return (
              <li
                key={label}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "border-t-2 pt-2 text-xs sm:text-sm",
                  done && "border-primary font-medium text-foreground",
                  active && "border-primary font-semibold text-primary-text",
                  !done && !active && "border-border text-muted-foreground",
                )}
              >
                <span className="font-mono tabular-nums">{index + 1}.</span>{" "}
                {label}
              </li>
            );
          })}
        </ol>
      </header>
      {serverError && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {serverError}
        </p>
      )}
      {currentStep === 1 && <OnboardingStep1 form={form} onNext={nextStep} />}
      {currentStep === 2 && (
        <OnboardingStep2 form={form} onNext={nextStep} onBack={prevStep} />
      )}
      {currentStep === 3 && <OnboardingStep3 form={form} onEdit={goToStep} />}
    </div>
  );
}
