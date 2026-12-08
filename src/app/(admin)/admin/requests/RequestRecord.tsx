"use client";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import Link from "next/link";
import { format } from "date-fns";
import { StatusBadge } from "../status-badge";
import { formatDateOnly } from "@/lib/appointment-rules";
import type { getAdminRequestRecord } from "./actions";
import { PaymentDetails } from "../payments/PaymentDetails";
import { scheduleHref } from "../workspace-links";
import { useSearchParams } from "next/navigation";
const nextActions: Record<
  string,
  {
    label: string;
    nextStatus: string;
    variant: "default" | "destructive";
  } | null
> = {
  Pending: { label: "Process", nextStatus: "Processing", variant: "default" },
  Processing: { label: "Mark Ready", nextStatus: "Ready", variant: "default" },
  Ready: {
    label: "Mark Completed",
    nextStatus: "Completed",
    variant: "default",
  },
  Completed: null,
  Rejected: null,
  Cancelled: null,
};

interface RequestRecordProps {
  request: NonNullable<Awaited<ReturnType<typeof getAdminRequestRecord>>>;
  onMarkPaid: (id: string) => void;
  onRefund: (id: string) => void;
  onStatusUpdate: (id: string, status: string) => void;
  onReject: (id: string, reason: string) => void;
  isPending: boolean;
}

export function RequestRecord({
  request,
  onMarkPaid,
  onRefund,
  onStatusUpdate,
  onReject,
  isPending,
}: RequestRecordProps) {
  const schedule = useSearchParams().get("schedule") ?? "";

  const action = nextActions[request.status];
  const steps = ["Pending", "Processing", "Ready", "Completed"];
  const currentStep = steps.indexOf(request.status);
  return (
    <div className="space-y-6">
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Student</p>
            <p className="font-medium">
              {request.user.studentProfile?.fullName ?? request.user.email}
            </p>
            <p className="text-sm text-muted-foreground">
              {request.user.studentProfile?.studentNumber ?? "—"}
              {request.user.studentProfile?.course
                ? ` • ${request.user.studentProfile.course}`
                : ""}
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Date Requested</p>
            <p className="font-medium">
              {format(new Date(request.createdAt), "MMM dd, yyyy")}
            </p>
          </div>
          <div className="col-span-2">
            <p className="text-sm text-muted-foreground">Reference</p>
            <p className="font-mono text-sm font-medium">
              {request.referenceNumber}
            </p>
          </div>
          <div className="col-span-2">
            <p className="text-sm text-muted-foreground">Documents</p>
            <div className="mt-1 space-y-1">
              {request.items.map((item) => (
                <div
                  key={item.documentType.name}
                  className="flex justify-between gap-4 text-sm"
                >
                  <span>{item.documentType.name}</span>
                  <span>₱{item.unitPrice.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Total Price</p>
            <p className="font-medium">
              ₱{request.totalPrice.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Status</p>
            <StatusBadge status={request.status} />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Payment</p>
            <p className="font-medium">
              {request.payment
                ? `${request.payment.method} — ${request.payment.status}`
                : "Not paid"}
            </p>
          </div>
        </div>

        {request.declineReason && (
          <div>
            <p className="text-sm text-muted-foreground">Rejection Reason</p>
            <p className="text-sm text-destructive">{request.declineReason}</p>
          </div>
        )}

        {currentStep >= 0 && (
          <section aria-label="Request progress">
            <h3 className="font-semibold">
              Request progress: <strong>{request.status}</strong>
            </h3>
            <ol className="mt-1 flex flex-wrap items-center gap-x-2 text-sm">
              {steps.map((step, index) => (
                <li
                  key={step}
                  aria-current={index === currentStep ? "step" : undefined}
                  className={
                    index === currentStep
                      ? "font-semibold"
                      : "text-muted-foreground"
                  }
                >
                  {index > 0 && (
                    <span
                      aria-hidden="true"
                      className="mr-2 text-muted-foreground"
                    >
                      ·
                    </span>
                  )}
                  {step}
                </li>
              ))}
            </ol>
          </section>
        )}
        <section>
          <h3 className="font-semibold">Pickup</h3>
          {request.appointment ? (
            <>
              <p>
                {formatDateOnly(request.appointment.date)} ·{" "}
                {request.appointment.timeSlot} · {request.appointment.status}
              </p>
              <Link
                className="underline"
                href={scheduleHref(request.appointment.id, schedule)}
              >
                Open booking
              </Link>
            </>
          ) : (
            <p>No pickup booked.</p>
          )}
        </section>
        {request.payment && (
          <PaymentDetails
            payment={request.payment}
            onMarkPaid={onMarkPaid}
            onRefund={onRefund}
            isPending={isPending}
          />
        )}
      </div>
      {action && (
        <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-end">
          {action?.nextStatus === "Completed" &&
            request.payment?.status !== "Paid" && (
              <p className="text-sm text-muted-foreground sm:mr-auto">
                Mark the payment as paid before completing this request.
              </p>
            )}
          <Button
            variant="destructive"
            onClick={() => {
              const textarea = document.getElementById(
                `reject-${request.id}`,
              ) as HTMLTextAreaElement;
              if (textarea) {
                textarea.value = "";
              }
              const form = document.getElementById(`reject-form-${request.id}`);
              form?.classList.toggle("hidden");
            }}
            disabled={
              isPending ||
              request.payment?.status === "Paid" ||
              request.payment?.status === "Refunded"
            }
          >
            Reject
          </Button>
          <Button
            variant={action.variant}
            onClick={() => onStatusUpdate(request.id, action.nextStatus)}
            disabled={
              isPending ||
              (action.nextStatus === "Completed" &&
                request.payment?.status !== "Paid")
            }
          >
            {action.label}
          </Button>
        </div>
      )}

      <form
        id={`reject-form-${request.id}`}
        className="hidden space-y-3 pt-2"
        onSubmit={(e) => {
          e.preventDefault();
          const formData = new FormData(e.currentTarget);
          const reason = formData.get("reason") as string;
          if (reason.trim()) {
            onReject(request.id, reason.trim());
          }
        }}
      >
        <Textarea
          id={`reject-${request.id}`}
          name="reason"
          aria-label="Rejection reason"
          placeholder="Enter rejection reason..."
          className="min-h-20"
          required
        />
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const form = document.getElementById(`reject-form-${request.id}`);
              form?.classList.add("hidden");
            }}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="destructive"
            size="sm"
            disabled={isPending}
          >
            Confirm Reject
          </Button>
        </div>
      </form>
    </div>
  );
}
