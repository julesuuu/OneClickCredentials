import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FlowStep } from "@/app/(student)/dashboard/requests/[id]/flow-types";

const STEPS: { id: FlowStep; label: string }[] = [
  { id: "details", label: "Details" },
  { id: "payment", label: "Payment" },
  { id: "appointment", label: "Pickup" },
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
      aria-label="Request steps"
      className="grid grid-cols-3 items-start"
    >
      {STEPS.map((step, index) => {
        const isDone = completed[step.id];
        const isCurrent = currentStep === step.id;
        const isDisabled = disabled.includes(step.id);

        return (
          <li key={step.id} className="relative min-w-0">
            {index > 0 && (
              <span
                aria-hidden
                className={cn(
                  "pointer-events-none absolute top-[1.125rem] right-1/2 left-[-50%] h-0.5",
                  completed[STEPS[index - 1].id]
                    ? "bg-sidebar-primary"
                    : "bg-border",
                )}
              />
            )}
            <button
              type="button"
              onClick={() => onSelect(step.id)}
              disabled={isDisabled}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "relative z-10 flex min-h-11 w-full flex-col items-center gap-2 rounded-lg py-1 text-center text-xs leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-ring @min-[21rem]/flow:text-sm",
                isCurrent && "font-semibold text-sidebar-primary",
                isDone && !isCurrent && "font-medium text-foreground",
                !isDone && !isCurrent && "text-muted-foreground",
                isDisabled && "cursor-not-allowed",
              )}
            >
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full border bg-card text-sm font-semibold tabular-nums transition-colors",
                  isDone && "border-sidebar-primary bg-card text-sidebar-primary",
                  isCurrent && "ring-2 ring-sidebar-primary ring-offset-2 ring-offset-card",
                  isCurrent && !isDone && "border-primary bg-primary text-primary-foreground",
                  !isDone &&
                    !isCurrent &&
                    "border-border text-muted-foreground",
                )}
              >
                {isDone ? <Check aria-hidden className="size-3.5" /> : index + 1}
              </span>
              <span className="max-w-full wrap-anywhere">
                {step.label}
                {step.id === "appointment" && (
                  <span className="@max-[26rem]/flow:sr-only"> appointment</span>
                )}
              </span>
              {isDone && <span className="sr-only">Complete</span>}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
