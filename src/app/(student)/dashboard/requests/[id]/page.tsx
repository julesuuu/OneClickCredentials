import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getRequestFlow } from "./flow-data";
import { RequestFlow } from "./RequestFlow";
import type { FlowStep } from "./flow-types";

const STEPS: FlowStep[] = ["details", "payment", "appointment"];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const flow = await getRequestFlow(id);
  return {
    title: flow
      ? `Request ${flow.request.referenceNumber}`
      : "Request details",
  };
}

export default async function RequestFlowPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ step?: string; checkout?: string }>;
}) {
  const { id } = await params;
  const { step, checkout } = await searchParams;
  const flow = await getRequestFlow(id);

  if (!flow) notFound();

  const requested = STEPS.find((candidate) => candidate === step);
  const maxIndex = flow.isTerminal ? 0 : flow.steps.payment ? 2 : 1;
  const clamped =
    requested && STEPS.indexOf(requested) <= maxIndex
      ? requested
      : flow.nextStep;

  return (
    <RequestFlow flow={flow} initialStep={clamped} checkoutFailed={checkout === "failed"} />
  );
}
