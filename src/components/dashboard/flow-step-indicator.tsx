import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FlowStep } from "@/app/(student)/dashboard/applications/[id]/flow-types";

const STEPS: { id: FlowStep; label: string }[] = [
  { id: "details", label: "Details" },
  { id: "payment", label: "Payment" },
  { id: "appointment", label: "Pickup appointment" },
];

interface FlowStepIndicatorProps {
  currentStep: FlowStep;
  completed: Record<FlowStep, boolean>;
  disabled: FlowStep[];
  onSelect: (step: FlowStep) => void;
}

export function FlowStepIndicator({
  currentStep,
  completed,
  disabled,
  onSelect,
}: FlowStepIndicatorProps) {
  return (
    <ol
      aria-label="Application steps"
      className="grid grid-cols-3 items-start gap-1"
    >
      {STEPS.map((step, index) => {
        const isDone = completed[step.id];
        const isCurrent = currentStep === step.id;
        const isDisabled = disabled.includes(step.id);

        return (
          <li key={step.id} className="min-w-0">
            <button
              type="button"
              onClick={() => onSelect(step.id)}
              disabled={isDisabled}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "flex min-h-11 w-full flex-col items-center gap-1 rounded-md px-1 py-1 text-center text-sm leading-tight focus-visible:outline-2 focus-visible:outline-ring",
                isCurrent && "font-semibold text-primary",
                isDisabled && "cursor-not-allowed opacity-50",
              )}
            >
              <span
                className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full border text-xs",
                  isDone && "border-primary bg-primary text-primary-foreground",
                  isCurrent && !isDone && "border-primary text-primary",
                )}
              >
                {isDone ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </span>
              <span className="max-w-full wrap-anywhere">{step.label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
