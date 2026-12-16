"use client";

import { useState } from "react";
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
  const [activeStep, setActiveStep] = useState<FlowStep>(initialStep);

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
      className="mx-auto flex h-full min-h-0 w-full max-w-4xl flex-col gap-3 sm:gap-4"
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
            onSelect={setActiveStep}
          />
        </CardContent>
      </Card>

      <section
        key={activeStep}
        aria-label="Active request step"
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto rounded-xl bg-card p-px wrap-anywhere focus-visible:outline-2 focus-visible:outline-ring [&>[data-slot=card]]:min-h-full"
      >
        {activeStep === "details" && (
          <DetailsStep
            flow={flow}
            onContinue={
              flow.isTerminal ? undefined : () => setActiveStep("payment")
            }
          />
        )}
        {activeStep === "payment" && (
          <PaymentStep
            flow={flow}
            onContinue={() => setActiveStep("appointment")}
          />
        )}
        {activeStep === "appointment" && <AppointmentStep flow={flow} />}
      </section>
    </div>
  );
}
