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

  return (
    <div className="container mx-auto max-w-4xl space-y-6 py-8">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>Application progress</CardTitle>
              <p className="text-sm text-muted-foreground">
                {flow.request.documentSummary} · {flow.request.referenceNumber}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">Total</p>
              <p className="text-lg font-semibold">
                ₱{flow.request.totalPrice.toLocaleString()}
              </p>
            </div>
          </div>
          {flow.isTerminal && (
            <Badge variant="destructive">
              This application is {flow.request.status.toLowerCase()} — no further
              steps are available.
            </Badge>
          )}
        </CardHeader>
        <CardContent>
          <FlowStepIndicator
            currentStep={activeStep}
            completed={flow.steps}
            disabled={disabled}
            onSelect={setActiveStep}
          />
        </CardContent>
      </Card>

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
    </div>
  );
}
