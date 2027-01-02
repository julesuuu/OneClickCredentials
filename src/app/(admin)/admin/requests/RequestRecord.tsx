"use client";

import Link from "next/link";
import { StatusBadge } from "../status-badge";
import { formatDateOnly } from "@/lib/appointment-rules";
import { scheduleHref } from "../workspace-links";
import type { getAdminRequestRecord } from "./actions";
import { PickupCancellationHistory } from "./pickup-cancellation-history";

const steps = ["Pending", "Processing", "Ready", "Completed"];

export function RequestRecord({
  request,
  schedule = "",
}: {
  request: NonNullable<Awaited<ReturnType<typeof getAdminRequestRecord>>>;
  schedule?: string;
}) {
  const currentStep = steps.indexOf(request.status);
  const student = request.user.studentProfile;

  return (
    <div className="space-y-4 wrap-anywhere">
      <dl className="grid grid-cols-2 gap-4 [&_dd]:mt-1 @max-[24rem]:grid-cols-1">
        <div className="col-span-full">
          <dt className="text-sm text-muted-foreground">Student</dt>
          <dd className="font-medium">
            {student?.fullName ?? request.user.email}
          </dd>
          <dd className="text-sm text-muted-foreground">
            {student?.studentNumber ?? "No student number"}
            {student?.course ? ` · ${student.course}` : ""}
          </dd>
          {student && (
            <dd className="text-sm text-muted-foreground">
              {request.user.email}
            </dd>
          )}
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Requested</dt>
          <dd className="font-medium">
            {new Date(request.createdAt).toLocaleDateString("en-PH", {
              timeZone: "Asia/Manila",
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Request status</dt>
          <dd className="[&_[data-slot=badge]]:h-auto [&_[data-slot=badge]]:max-w-full [&_[data-slot=badge]]:whitespace-normal">
            <StatusBadge status={request.status} />
          </dd>
        </div>
        <div className="col-span-full">
          <dt className="text-sm text-muted-foreground">Documents</dt>
          <dd className="space-y-2 rounded-md bg-secondary p-3">
            {request.items.map((item) => (
              <div
                key={item.documentType.name}
                className="flex justify-between gap-4 text-sm @max-[24rem]:flex-col @max-[24rem]:gap-1"
              >
                <span>{item.documentType.name}</span>
                <span className="shrink-0 tabular-nums">
                  ₱{item.unitPrice.toLocaleString()}
                </span>
              </div>
            ))}
          </dd>
          <dd className="flex justify-between gap-4 border-t px-3 pt-2 font-semibold">
            <span>Total</span>
            <span className="tabular-nums">
              ₱{request.totalPrice.toLocaleString()}
            </span>
          </dd>
        </div>
      </dl>

      {request.declineReason && (
        <div>
          <p className="text-sm text-muted-foreground">Rejection reason</p>
          <p className="text-sm text-destructive-text">{request.declineReason}</p>
        </div>
      )}

      {currentStep >= 0 && (
        <section aria-label="Request progress">
          <h3 className="font-semibold">Request progress</h3>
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
              className="inline-flex items-center text-sm text-primary-text underline max-md:min-h-11"
              href={scheduleHref(request.appointment.id, schedule)}
            >
              Open booking
            </Link>
            <PickupCancellationHistory pickup={request.appointment} />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">No pickup booked.</p>
        )}
      </section>
    </div>
  );
}
