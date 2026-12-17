"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "../status-badge";
import type { LookupRequestItem } from "./types";

export function LookupRequestsTab({
  requests,
  isLoading,
  isError,
  onRetry,
  selectedRequestId,
  onSelectRequest,
  pagination,
  children,
}: {
  requests: LookupRequestItem[] | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  selectedRequestId: string | null;
  onSelectRequest: (id: string) => void;
  children?: ReactNode;
  pagination?: ReactNode;
}) {
  if (isError) {
    return (
      <div className="space-y-3">
        <p className="font-medium">Could not load these requests.</p>
        <Button variant="outline" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  }
  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }
  if (!requests || requests.length === 0) {
    return children ?? <p className="text-sm text-muted-foreground">No requests yet.</p>;
  }

  return (
    <div className="space-y-4">
      <ul className="max-h-60 divide-y overflow-y-auto">
        {requests.map((request) => (
          <li key={request.id}>
            <button
              type="button"
              aria-pressed={request.id === selectedRequestId}
              onClick={() => onSelectRequest(request.id)}
              className={`flex min-h-11 w-full flex-wrap items-center gap-2 px-2 py-2 text-left text-sm transition-colors hover:bg-muted/60 focus-visible:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none ${
                request.id === selectedRequestId ? "bg-muted" : ""
              }`}
            >
              <span className="font-mono tabular-nums">
                {request.referenceNumber}
              </span>
              <StatusBadge status={request.status} />
            </button>
          </li>
        ))}
      </ul>
      {pagination}
      {children}
    </div>
  );
}
