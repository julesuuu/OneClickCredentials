"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FlowStepIndicator } from "@/components/dashboard/flow-step-indicator";
import type { FlowStep, RequestFlowData } from "./flow-types";
import { DetailsStep } from "./DetailsStep";
import { PaymentStep } from "./PaymentStep";
import { AppointmentStep } from "./AppointmentStep";

interface RequestFlowProps {
  flow: RequestFlowData;
  initialStep: FlowStep;
}

export function RequestFlow({ flow, initialStep }: RequestFlowProps) {
  const router = useRouter();
  const activeSectionRef = useRef<HTMLElement>(null);
  const [activeStep, setActiveStep] = useState<FlowStep>(initialStep);

  function selectStep(step: FlowStep) {
    setActiveStep(step);
    router.replace(`/dashboard/requests/${flow.request.id}?step=${step}`, {
      scroll: false,
    });
  }

  useEffect(() => {
    activeSectionRef.current?.focus({ preventScroll: true });
  }, [activeStep]);

  const disabled: FlowStep[] = flow.isTerminal
    ? ["payment", "appointment"]
    : flow.steps.payment
      ? []
      : ["appointment"];

  const refundedCancellation =
    flow.request.status === "Cancelled" &&
    flow.payment?.status === "Refunded";

  return (
    <div
      data-request-flow
      className="mx-auto flex w-full max-w-4xl flex-col gap-3 sm:gap-4"
    >
      <Card className="shrink-0 gap-3">
        <CardHeader className="border-b border-border/70 pb-3">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
            <div className="min-w-0 space-y-1">
              <CardTitle as="h1" className="text-base font-semibold">
                Request progress
              </CardTitle>
              <p className="line-clamp-2 wrap-anywhere text-sm text-foreground/90">
                {flow.request.documentSummary}
              </p>
              <p className="wrap-anywhere font-mono text-xs tabular-nums text-muted-foreground">
                {flow.request.referenceNumber}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-medium text-muted-foreground">Total</p>
              <p className="font-mono text-lg font-bold tabular-nums text-foreground">
                ₱{flow.request.totalPrice.toLocaleString()}
              </p>
            </div>
          </div>
          {flow.isTerminal && (
            <Badge
              variant={refundedCancellation ? "outline" : "destructive"}
              className="mt-1 w-fit max-w-full whitespace-normal"
            >
              {refundedCancellation
                ? "This request was refunded — no further steps are available."
                : `This request is ${flow.request.status.toLowerCase()} — no further steps are available.`}
            </Badge>
          )}
        </CardHeader>
        <CardContent className="pt-1">
          <FlowStepIndicator
            currentStep={activeStep}
            completed={flow.steps}
            disabled={disabled}
            onSelect={selectStep}
          />
        </CardContent>
      </Card>

      <p className="sr-only" role="status" aria-live="polite">
        Step {activeStep === "details" ? 1 : activeStep === "payment" ? 2 : 3} of 3: {activeStep === "details" ? "Request details" : activeStep === "payment" ? "Payment" : "Pickup appointment"}
      </p>
      <section
        ref={activeSectionRef}
        key={activeStep}
        aria-label="Active request step"
        tabIndex={-1}
        className="rounded-xl bg-card p-px wrap-anywhere outline-none focus-visible:outline-2 focus-visible:outline-ring [&>[data-slot=card]]:min-h-full"
      >
        {activeStep === "details" && (
          <DetailsStep
            flow={flow}
            onContinue={
              flow.isTerminal ? undefined : () => selectStep("payment")
            }
          />
        )}
        {activeStep === "payment" && (
          <PaymentStep
            flow={flow}
            onContinue={() => selectStep("appointment")}
          />
        )}
        {activeStep === "appointment" && <AppointmentStep flow={flow} />}
      </section>
    </div>
  );
}
