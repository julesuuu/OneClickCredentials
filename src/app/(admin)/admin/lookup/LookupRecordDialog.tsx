"use client";

import Link from "next/link";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { accountQueryKeys } from "@/lib/account-query-keys";
import type { AccountActor } from "@/lib/account-permissions";
import { getAccountDetail } from "../accounts/actions";
import { LookupAccountTab } from "./LookupAccountTab";
import { LookupAppointmentsTab } from "./LookupAppointmentsTab";
import { LookupAppointmentDetail } from "./LookupAppointmentDetail";
import { LookupLoadMore } from "./LookupLoadMore";
import { LookupRequestDetail } from "./LookupRequestDetail";
import { LookupRequestsTab } from "./LookupRequestsTab";
import { LookupTabs } from "./LookupTabs";
import {
  getLookupAppointmentsForUser,
  getLookupRequestsForUser,
} from "./actions";
import type { LookupSelection, LookupTab } from "./types";

export function LookupRecordDialog({
  selection,
  viewer,
  onClose,
  restoreFocus,
}: {
  selection: LookupSelection;
  viewer: AccountActor;
  onClose: () => void;
  restoreFocus: () => void;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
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
  const requests = useInfiniteQuery({
    queryKey: [
      "admin-lookup",
      viewer.id,
      viewer.role,
      "requests",
      selection.userId,
    ],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => getLookupRequestsForUser(selection.userId, pageParam),
    getNextPageParam: (page) => page.nextCursor,
    enabled: tab === "requests",
  });
  const appointments = useInfiniteQuery({
    queryKey: [
      "admin-appointments",
      viewer.id,
      viewer.role,
      "appointments",
      selection.userId,
    ],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => getLookupAppointmentsForUser(selection.userId, pageParam),
    getNextPageParam: (page) => page.nextCursor,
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
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        layout="wide-form"
        className="wrap-anywhere"
        onOpenAutoFocus={(event) => {
          if (!titleRef.current) return;
          event.preventDefault();
          titleRef.current.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <DialogHeader className="border-b pb-4 pr-10">
          <div className="flex items-center gap-2 sm:gap-3">
            <DialogTitle tabIndex={-1} ref={titleRef} className="min-w-0 text-lg">
              {displayName}
              {studentNumber && (
                <span className="font-mono text-sm font-normal text-muted-foreground">
                  {" · "}
                  {studentNumber}
                </span>
              )}
            </DialogTitle>
            {tab === "account" && accountData && (
              <Button asChild className="sm:min-h-8">
                <Link href={accountHref}>Open account</Link>
              </Button>
            )}
          </div>
          <DialogDescription className="sr-only">
            Account, requests, and appointments for the selected record.
          </DialogDescription>
        </DialogHeader>

        <LookupTabs tab={tab} onTabChange={setTab} />

        <div
          id="lookup-panel"
          role="tabpanel"
          aria-labelledby={`lookup-tab-${tab}`}
          tabIndex={0}
          className="max-md:[&_a]:inline-flex max-md:[&_a]:min-h-11 max-md:[&_a]:items-center max-md:[&_summary]:content-center max-md:[&_summary]:min-h-11"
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
              requests={requests.data?.pages.flatMap((page) => page.items)}
              isLoading={requests.isLoading}
              isError={requests.isError && !requests.data}
              onRetry={() => requests.refetch()}
              selectedRequestId={selectedRequestId}
              onSelectRequest={setSelectedRequestId}
              pagination={requests.hasNextPage && (
                <LookupLoadMore
                  label="requests"
                  isLoading={requests.isFetching}
                  isError={requests.isFetchNextPageError}
                  onLoad={() => requests.fetchNextPage()}
                />
              )}
            >
              {selectedRequestId && (
                <LookupRequestDetail requestId={selectedRequestId} viewer={viewer} />
              )}
            </LookupRequestsTab>
          )}
          {tab === "appointments" && (
            <LookupAppointmentsTab
              appointments={appointments.data?.pages.flatMap((page) => page.items)}
              isLoading={appointments.isLoading}
              isError={appointments.isError && !appointments.data}
              onRetry={() => appointments.refetch()}
              selectedAppointmentId={selectedAppointmentId}
              onSelectAppointment={setSelectedAppointmentId}
              pagination={appointments.hasNextPage && (
                <LookupLoadMore
                  label="appointments"
                  isLoading={appointments.isFetching}
                  isError={appointments.isFetchNextPageError}
                  onLoad={() => appointments.fetchNextPage()}
                />
              )}
            >
              {selectedAppointmentId && (
                <LookupAppointmentDetail
                  userId={selection.userId}
                  appointmentId={selectedAppointmentId}
                  viewer={viewer}
                />
              )}
            </LookupAppointmentsTab>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
