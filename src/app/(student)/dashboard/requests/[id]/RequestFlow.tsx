"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RequestStatusBadge } from "@/components/dashboard/request-status-badge";
import { FlowStepIndicator } from "@/components/dashboard/flow-step-indicator";
import type { FlowStep, RequestFlowData } from "./flow-types";
import { getEditOptions } from "./edit-options";
import { DetailsStep } from "./DetailsStep";
import { PaymentStep } from "./PaymentStep";

const AppointmentStep = dynamic(() => import("./AppointmentStep").then((m) => m.AppointmentStep), {
  loading: () => <p role="status" className="p-4">Loading pickup dates…</p>,
});
const NewRequestForm = dynamic(() => import("../new/NewRequestForm").then((m) => m.NewRequestForm), {
  loading: () => <p role="status" className="p-4">Loading editor…</p>,
});

function EditDocuments({ flow, onExitEdit, onCancel }: {
  flow: RequestFlowData;
  onExitEdit: (url: string) => void;
  onCancel: () => void;
}) {
  const { request, revision, studentId } = flow;
  const options = useQuery({
    queryKey: ["edit-options", studentId, request.id, revision],
    queryFn: () => getEditOptions(request.id, revision),
    gcTime: 0,
    staleTime: Infinity,
    retry: false,
  });
  if (options.isPending) return <p role="status" className="p-4">Loading documents…</p>;
  if (!options.data) {
    return (
      <div className="space-y-3 p-4">
        <p role="alert">{options.isError
          ? "Couldn’t load documents. Please try again."
          : "This request has changed. Return to details to see its current status."}</p>
        <Button variant="outline" onClick={onCancel}>Return to details</Button>
      </div>
    );
  }
  return (
    <NewRequestForm
      studentId={studentId}
      {...options.data}
      edit={{
        requestId: request.id,
        revision,
        items: request.documents.map(({ documentTypeId, unitPrice }) => ({
          documentTypeId, unitPrice,
        })),
      }}
      onExitEdit={onExitEdit}
    />
  );
}

interface RequestFlowProps {
  flow: RequestFlowData;
  initialStep: FlowStep;
  checkoutFailed?: boolean;
}

const FLOW_STEPS: FlowStep[] = ["details", "payment", "appointment"];

/** Destination step encoded in a saved-request path, if any. */
export function flowStepFromPath(url: string): FlowStep | null {
  const query = url.split("?")[1];
  if (!query) return null;
  const step = new URLSearchParams(query).get("step");
  return step !== null && FLOW_STEPS.includes(step as FlowStep)
    ? (step as FlowStep)
    : null;
}

export function RequestFlow({ flow, initialStep, checkoutFailed }: RequestFlowProps) {
  const router = useRouter();
  const activeSectionRef = useRef<HTMLElement>(null);
  const previousStep = useRef(initialStep);
  const [selectedStep, setActiveStep] = useState<FlowStep>(initialStep);
  // A restored or refreshed request can lose appointment eligibility.
  const activeStep = selectedStep === "appointment" && !flow.steps.payment
    ? "payment"
    : selectedStep;
  const [editing, setEditing] = useState(false);

  // Soft navigation preserves this component's state, so a new initialStep
  // (e.g. an edit reconfirmation landing on payment/appointment, or a
  // failed checkout launch) must resync the visible step. Manual stepper
  // clicks set the same step before replacing the URL, so they agree.
  useEffect(() => {
    setActiveStep(initialStep);
  }, [initialStep]);

  useEffect(() => {
    // Browser Back can restore a pre-checkout cash selection and its unlocked
    // appointment step. Reload the saved request before accepting more input.
    if (editing || activeStep === "details") return;
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, [activeStep, editing]);

  function selectStep(step: FlowStep) {
    setEditing(false);
    setActiveStep(step);
    router.replace(`/dashboard/requests/${flow.request.id}?step=${step}`, {
      scroll: false,
    });
  }

  useEffect(() => {
    const section = activeSectionRef.current;
    section?.focus({ preventScroll: true });
    if (previousStep.current !== activeStep) {
      section?.scrollIntoView({ block: "start" });
    }
    previousStep.current = activeStep;
  }, [activeStep]);

  const disabled: FlowStep[] = flow.isTerminal
    ? ["payment", "appointment"]
    : flow.steps.payment
      ? []
      : ["appointment"];

  const refundedCancellation =
    flow.request.status === "Cancelled" && flow.payment?.status === "Refunded";

  return (
    <div
      data-request-flow
      className="@container/flow mx-auto flex w-full max-w-4xl flex-col gap-3 wrap-anywhere sm:gap-4"
    >
      <Card className="shrink-0 gap-3">
        <CardHeader className="border-b border-border/70 pb-3">
          <div className="grid grid-cols-1 items-start gap-2 @min-[21rem]/flow:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0 space-y-1">
              <CardTitle as="h1" className="text-base font-semibold">
                Request progress
              </CardTitle>
              <p className="text-sm text-foreground/90 @min-[21rem]/flow:line-clamp-2">
                {flow.request.documentSummary}
              </p>
              <p className="wrap-anywhere font-mono text-xs tabular-nums text-muted-foreground">
                {flow.request.referenceNumber}
              </p>
            </div>
            <div className="@min-[21rem]/flow:text-right">
              <p className="text-xs font-medium text-muted-foreground">Total</p>
              <p className="text-lg font-semibold tabular-nums text-foreground">
                ₱{flow.request.totalPrice.toLocaleString()}
              </p>
            </div>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
            <span className="sr-only">Request status:</span>
            <RequestStatusBadge
              status={refundedCancellation ? "Refunded" : flow.request.status}
            />
            {flow.isTerminal && (
              <span className="text-muted-foreground">
                No further steps are available.
              </span>
            )}
          </div>
          {flow.request.status === "Rejected" && (
            <p className="mt-1 wrap-anywhere text-sm">
              {flow.request.declineReason && (
                <><strong>Reason for rejection:</strong> {flow.request.declineReason}{" "}</>
              )}
              Contact the registrar with your request reference for next steps.
            </p>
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
        Step {activeStep === "details" ? 1 : activeStep === "payment" ? 2 : 3}{" "}
        of 3:{" "}
        {activeStep === "details"
          ? "Request details"
          : activeStep === "payment"
            ? "Payment"
            : "Pickup appointment"}
      </p>
      <section
        id={flow.request.referenceNumber}
        ref={activeSectionRef}
        key={activeStep}
        aria-label={
          editing
            ? "Edit documents"
            : activeStep === "details"
              ? "Request details"
              : activeStep === "payment"
                ? "Payment"
                : "Pickup appointment"
        }
        tabIndex={-1}
        className="scroll-mt-3 rounded-xl bg-card p-px wrap-anywhere outline-none focus-visible:outline-2 focus-visible:outline-ring [&>[data-slot=card]]:min-h-full"
      >
        {editing && flow.canEdit ? (
          <EditDocuments
            flow={flow}
            onCancel={() => {
              setEditing(false);
              router.refresh();
            }}
            onExitEdit={(url) => {
              setEditing(false);
              // Land on the destination step immediately; the navigation
              // below (and the initialStep sync) confirm the same step.
              const destination = flowStepFromPath(url);
              if (destination) setActiveStep(destination);
              router.refresh();
            }}
          />
        ) : activeStep === "details" ? (
          <DetailsStep
            flow={flow}
            onContinue={
              flow.isTerminal ? undefined : () => selectStep("payment")
            }
            onEdit={flow.canEdit ? () => {
              void import("../new/NewRequestForm");
              setEditing(true);
            } : undefined}
          />
        ) : null}
        {!editing && activeStep === "payment" && (
          <PaymentStep
            flow={flow}
            checkoutFailed={checkoutFailed}
            onContinue={() => selectStep("appointment")}
          />
        )}
        {!editing && activeStep === "appointment" && (
          <AppointmentStep flow={flow} />
        )}
      </section>
    </div>
  );
}
