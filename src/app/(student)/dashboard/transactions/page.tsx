import { format } from "date-fns";
import { Check, Circle, CircleDot } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { canCancelApplication } from "@/lib/application-rules";
import {
  canBookAppointment,
  earliestBookableDate,
  formatDateOnly,
  isPaymentStepComplete,
  isTerminalRequest,
  startOfUtcDay,
} from "@/lib/appointment-rules";
import { canStartCheckout } from "@/lib/payment-rules";
import { summarizeDocuments } from "@/lib/request-documents";
import { CancelControl, ManagePickup } from "./TrackerActions";

const stages = [
  { status: "Pending", label: "Application submitted" },
  { status: "Processing", label: "Processing" },
  { status: "Ready", label: "Ready for pickup" },
  { status: "Completed", label: "Completed" },
];

const trackerPriority = new Map([
  ["Ready", 0],
  ["Processing", 1],
  ["Pending", 2],
]);

function Progress({ current }: { current: number }) {
  return (
    <details>
      <summary className="w-fit cursor-pointer py-3 text-sm font-medium">
        View progress
      </summary>
      <ol className="ml-2 space-y-3 border-l pl-4 text-sm">
        {stages.map(({ status, label }, i) => {
          const done = i < current || current === stages.length - 1;
          const Icon = done ? Check : i === current ? CircleDot : Circle;
          return (
            <li
              key={status}
              aria-current={i === current ? "step" : undefined}
              className={`flex items-center gap-2 ${i === current ? "font-semibold text-primary" : "text-muted-foreground"}`}
            >
              <Icon aria-hidden className="size-4 shrink-0" />
              {label}
              <span className="sr-only">
                {done ? "complete" : i === current ? "current" : "upcoming"}
              </span>
            </li>
          );
        })}
      </ol>
    </details>
  );
}

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ canceled?: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) redirect("/auth/sign-in");
  if (session.user.role === "admin") redirect("/admin");
  const profile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!profile) redirect("/dashboard/onboarding");
  const requests = await prisma.documentRequest.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    include: {
      items: {
        select: { documentType: { select: { name: true } } },
        orderBy: { documentType: { name: "asc" } },
      },
      payment: {
        select: {
          amount: true,
          status: true,
          channel: true,
          failureReason: true,
        },
      },
      appointment: {
        select: { id: true, date: true, timeSlot: true, status: true },
      },
    },
  });
  // The stable sort preserves newest submission first within each priority.
  requests.sort(
    (a, b) =>
      (trackerPriority.get(a.status) ?? 3) - (trackerPriority.get(b.status) ?? 3),
  );
  const { canceled } = await searchParams;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Transactions</h1>
        <p className="mt-1 text-muted-foreground">
          Track your document applications and manage their pickups.
        </p>
      </header>
      {canceled === "1" && (
        <p role="status">Checkout canceled — no payment was taken.</p>
      )}
      {!requests.length && (
        <div className="space-y-4 border-t py-6">
          <p>No applications yet.</p>
          <Button asChild>
            <Link href="/dashboard/applications/new">Start an application</Link>
          </Button>
        </div>
      )}
      <ul className="divide-y border-t">
        {requests.map((request) => {
          const { payment, appointment } = request;
          const rules = {
            requestStatus: request.status,
            paymentStatus: payment?.status ?? null,
            paymentChannel: payment?.channel ?? null,
          };
          const terminal = isTerminalRequest(rules);
          const current = stages.findIndex(
            (stage) => stage.status === request.status,
          );
          const cashDue =
            payment?.status === "Pending" && payment.channel === "CASH";
          const pay =
            payment &&
            canStartCheckout(payment.status, request.status) &&
            !isPaymentStepComplete(rules);
          const book = canBookAppointment({
            ...rules,
            existingAppointmentStatus: appointment?.status ?? null,
          });
          const documents = summarizeDocuments(
            request.items.map((item) => item.documentType.name),
          );
          const detail = `/dashboard/applications/${request.id}`;
          return (
            <li
              id={`application-${request.id}`}
              key={request.id}
              className="space-y-2 py-6 wrap-anywhere scroll-mt-20"
            >
              <h2 className="text-lg font-semibold">{documents}</h2>
              <p className="text-sm text-muted-foreground">
                {request.referenceNumber} · Submitted{" "}
                {format(request.createdAt, "MMM d, yyyy")}
              </p>
              <p className="font-semibold">
                {stages[current]?.label ?? request.status}
              </p>
              {request.status === "Rejected" && request.declineReason && (
                <p className="text-sm text-destructive">
                  {request.declineReason}
                </p>
              )}
              {current >= 0 && <Progress current={current} />}
              <p className="text-sm">
                <strong>Payment:</strong> ₱
                {(payment?.amount ?? request.totalPrice).toLocaleString()}{" "}
                {cashDue
                  ? "due at pickup"
                  : (payment?.status.toLowerCase() ?? "not paid")}
              </p>
              {payment?.status === "Failed" && payment.failureReason && (
                <p className="text-sm text-destructive">
                  {payment.failureReason}
                </p>
              )}
              {appointment && (
                <p className="text-sm">
                  <strong>Pickup:</strong>{" "}
                  {formatDateOnly(appointment.date, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}{" "}
                  ({appointment.timeSlot}) — {appointment.status}
                </p>
              )}
              {!terminal &&
                appointment?.status === "Scheduled" &&
                startOfUtcDay(appointment.date) >= earliestBookableDate() && (
                  <ManagePickup
                    appointment={appointment}
                    documents={documents}
                    reference={request.referenceNumber}
                  />
                )}
              <div className="flex flex-wrap items-center gap-2">
                {pay && (
                  <Button asChild className="min-h-11">
                    <Link href={`${detail}?step=payment`}>Pay</Link>
                  </Button>
                )}
                {book && (
                  <Button asChild className="min-h-11">
                    <Link href={`${detail}?step=appointment`}>
                      Schedule pickup
                    </Link>
                  </Button>
                )}
                {canCancelApplication({
                  ...rules,
                  appointmentStatus: appointment?.status ?? null,
                }) && (
                  <CancelControl
                    kind="application"
                    id={request.id}
                    reference={request.referenceNumber}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
