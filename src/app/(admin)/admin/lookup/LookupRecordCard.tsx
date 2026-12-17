"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useState } from "react";
import { accountQueryKeys } from "@/lib/account-query-keys";
import type { AccountActor } from "@/lib/account-permissions";
import { getAccountDetail } from "../accounts/actions";
import { LookupAccountTab } from "./LookupAccountTab";
import { LookupAppointmentsTab } from "./LookupAppointmentsTab";
import { LookupRequestDetail } from "./LookupRequestDetail";
import { LookupRequestsTab } from "./LookupRequestsTab";
import { LookupTabs } from "./LookupTabs";
import { scheduleHref } from "../workspace-links";
import {
  getLookupAppointmentsForUser,
  getLookupRequestsForUser,
} from "./actions";
import type { LookupSelection, LookupTab } from "./types";

export function LookupRecordCard({
  selection,
  viewer,
  onClose,
}: {
  selection: LookupSelection;
  viewer: AccountActor;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<LookupTab>(selection.initialTab);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(
    selection.kind === "request" ? selection.id : null,
  );
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<
    string | null
  >(selection.kind === "appointment" ? selection.id : null);

  const account = useQuery({
    queryKey: accountQueryKeys.detail(viewer, selection.userId),
    queryFn: () => getAccountDetail(selection.userId),
  });
  const requests = useQuery({
    queryKey: [
      "admin-lookup",
      viewer.id,
      viewer.role,
      "requests",
      selection.userId,
    ],
    queryFn: () => getLookupRequestsForUser(selection.userId),
    enabled: tab === "requests",
  });
  const appointments = useQuery({
    queryKey: [
      "admin-lookup",
      viewer.id,
      viewer.role,
      "appointments",
      selection.userId,
    ],
    queryFn: () => getLookupAppointmentsForUser(selection.userId),
    enabled: tab === "appointments",
  });

  const accountData = account.data;
  const displayName =
    accountData?.studentProfile?.fullName ??
    accountData?.name ??
    accountData?.email ??
    selection.label;
  const studentNumber = accountData?.studentProfile?.studentNumber;
  const accountHref = `/admin/accounts?account=${encodeURIComponent(selection.userId)}`;

  return (
    <section
      aria-label="Lookup record"
      className="rounded-lg border bg-card text-card-foreground wrap-anywhere"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b p-4">
        <div className="min-w-0">
          <h2
            tabIndex={-1}
            ref={focusRecordHeading}
            className="text-base font-semibold"
          >
            {displayName}
            {studentNumber && (
              <span className="font-mono text-sm font-normal text-muted-foreground">
                {" · "}{studentNumber}
              </span>
            )}
          </h2>
          {tab === "account" && accountData && (
            <Link href={accountHref} className="inline-flex min-h-11 items-center text-sm underline">
              Open account
            </Link>
          )}
        </div>
        <button
          type="button"
          aria-label="Close lookup card"
          onClick={onClose}
          className="flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <LookupTabs tab={tab} onTabChange={setTab} />

      <div
        id="lookup-panel"
        role="tabpanel"
        aria-labelledby={`lookup-tab-${tab}`}
        tabIndex={0}
        className="p-4 max-md:[&_a]:inline-flex max-md:[&_a]:min-h-11 max-md:[&_a]:items-center max-md:[&_summary]:content-center max-md:[&_summary]:min-h-11"
      >
        {tab === "account" && (
          <LookupAccountTab
            account={accountData}
            viewer={viewer}
            isLoading={account.isLoading}
            isError={account.isError}
            onRetry={() => account.refetch()}
          />
        )}
        {tab === "requests" && (
          <LookupRequestsTab
            requests={requests.data}
            isLoading={requests.isLoading}
            isError={requests.isError}
            onRetry={() => requests.refetch()}
            selectedRequestId={selectedRequestId}
            onSelectRequest={setSelectedRequestId}
          >
            {selectedRequestId && (
              <LookupRequestDetail requestId={selectedRequestId} viewer={viewer} />
            )}
          </LookupRequestsTab>
        )}
        {tab === "appointments" && (
          <>
            {appointments.data?.some((item) => item.id === selectedAppointmentId) &&
              selectedAppointmentId && (
                <Link href={scheduleHref(selectedAppointmentId)} className="inline-flex min-h-11 items-center text-sm underline">
                  Open appointment
                </Link>
              )}
            <LookupAppointmentsTab
              appointments={appointments.data}
              isLoading={appointments.isLoading}
              isError={appointments.isError}
              onRetry={() => appointments.refetch()}
              selectedAppointmentId={selectedAppointmentId}
              onSelectAppointment={setSelectedAppointmentId}
            />
          </>
        )}
      </div>
    </section>
  );
}

function focusRecordHeading(heading: HTMLHeadingElement | null) {
  heading?.focus();
}
