import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { summarizeDocuments } from "@/lib/request-documents";
import { StatusBadge } from "./status-badge";

export function DashboardRecordLink({
  href,
  action,
  request,
  children,
}: {
  href: string;
  action: string;
  request: {
    student: string;
    referenceNumber: string;
    documents: string[];
    status: string;
    payment: string;
  };
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="-mx-2 block rounded-md px-2 py-3 text-sm wrap-anywhere hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
    >
      {children}
      <span className="mt-1 block font-medium">{request.student}</span>
      <span className="block text-xs text-muted-foreground">
        <span className="font-mono">{request.referenceNumber}</span>
        {" · "}{summarizeDocuments(request.documents)}
      </span>
      <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
        <StatusBadge status={request.status} />
        <span className="text-xs text-muted-foreground tabular-nums">{request.payment}</span>
        <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium underline underline-offset-2">
          {action}<ArrowRight className="size-3.5" aria-hidden />
        </span>
      </span>
    </Link>
  );
}

export function QueueLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-1 rounded-sm text-sm font-medium tabular-nums underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-ring sm:min-h-9"
    >
      {children}
    </Link>
  );
}
