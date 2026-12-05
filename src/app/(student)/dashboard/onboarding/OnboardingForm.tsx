"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "@tanstack/react-form";
import { OnboardingStep1 } from "./_components/OnboardingStep1";
import { OnboardingStep2 } from "./_components/OnboardingStep2";
import { OnboardingStep3 } from "./_components/OnboardingStep3";
import { submitOnboardingAction } from "./actions";
import { toast } from "sonner";

export function OnboardingForm() {
  const [currentStep, setCurrentStep] = React.useState(1);
  const router = useRouter();

  const form = useForm({
    defaultValues: {
      fullName: "",
      gender: "MALE" as const,
      birthDate: new Date(),
      phoneNumber: "",
      lrn: "",
      studentNumber: "",
      course: "BSIT" as const,
      yearLevel: "FIRST_YEAR" as const,
    },
    onSubmit: async ({ value }) => {
      const result = await submitOnboardingAction(value);
      if (result.success) {
        toast.success("Your student profile is ready.");
        router.push("/dashboard");
      } else {
        toast.error(result.error || "Failed to submit onboarding.");
      }
    },
  });

  const nextStep = () => setCurrentStep((prev) => Math.min(prev + 1, 3));
  const prevStep = () => setCurrentStep((prev) => Math.max(prev - 1, 1));

  return (
    <div className="mx-auto w-full max-w-lg space-y-4 py-2 sm:py-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Set up your student profile
        </h1>
        <p aria-live="polite" className="text-sm text-muted-foreground">
          Step {currentStep} of 3
        </p>
        <progress
          className="block h-1 w-full accent-primary"
          aria-label="Profile setup progress"
          value={currentStep}
          max={3}
        />
      </header>
      {currentStep === 1 && <OnboardingStep1 form={form} onNext={nextStep} />}
      {currentStep === 2 && (
        <OnboardingStep2 form={form} onNext={nextStep} onBack={prevStep} />
      )}
      {currentStep === 3 && <OnboardingStep3 form={form} onBack={prevStep} />}
    </div>
  );
}
