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
    <ol className="flex items-center gap-2">
      {STEPS.map((step, index) => {
        const isDone = completed[step.id];
        const isCurrent = currentStep === step.id;
        const isDisabled = disabled.includes(step.id);

        return (
          <li key={step.id} className="flex flex-1 items-center gap-2">
            <button
              type="button"
              onClick={() => onSelect(step.id)}
              disabled={isDisabled}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-md px-2 py-1 text-sm",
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
              {step.label}
            </button>
            {index < STEPS.length - 1 && (
              <span className="h-px flex-1 bg-border" aria-hidden />
            )}
          </li>
        );
      })}
    </ol>
  );
}
