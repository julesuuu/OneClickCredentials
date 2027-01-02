"use client";

import { QrCode } from "lucide-react";
import QRCode from "react-qr-code";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";

interface ClaimStubProps {
  reference: string;
  student: string;
  studentNumber: string;
  documents: string[];
  amount: number;
  payment: string;
  reviewRequired: boolean;
  pickup: string;
}

export function ClaimStub({
  reference, student, studentNumber, documents, amount, payment, reviewRequired, pickup,
}: ClaimStubProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button className="min-h-11" aria-label={`View claim stub for ${reference}`}>
          <QrCode aria-hidden /> View claim stub
        </Button>
      </DialogTrigger>
      <DialogContent className="claim-stub @container/stub max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 wrap-anywhere">
        <DialogHeader className="px-3 pt-6 text-center sm:text-center">
          <DialogTitle className="px-3">Document claim stub</DialogTitle>
          <DialogDescription>
            OneClick Credentials · {reviewRequired ? "Payment under review" : "Ready for pickup"}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 justify-items-center gap-2 px-3 py-4">
          <div className="w-[200px] max-w-full rounded-lg bg-white p-[28px]">
            <QRCode className="h-auto max-w-full" value={reference} size={144} level="M" title="Request reference" />
          </div>
          <p className="font-mono text-lg font-semibold tracking-wide">{reference}</p>
        </div>
        <dl className="grid grid-cols-1 gap-x-4 gap-y-2 border-t border-dashed px-4 py-4 text-sm @min-[18rem]/stub:grid-cols-[auto_minmax(0,1fr)] @min-[18rem]/stub:[&_dd]:text-right [&_dd]:font-medium [&_dt]:text-muted-foreground">
          <dt>Student</dt><dd>{student}</dd>
          <dt>Student no.</dt><dd>{studentNumber}</dd>
          <dt>Documents</dt>
          <dd>{documents.map((name, i) => <div key={i}>{name}</div>)}</dd>
          <dt>Payment</dt>
          <dd>₱{amount.toLocaleString("en-PH")} · {reviewRequired ? "Under review" : payment}</dd>
          <dt>Pickup</dt><dd>{pickup}</dd>
        </dl>
        <p className="bg-secondary px-5 py-4 text-center text-sm font-medium">
          {reviewRequired
            ? "Don’t pay again. Contact the registrar before visiting. Once payment is confirmed, bring this stub and a valid ID to collect your documents."
            : "Show this stub and a valid ID at the registrar counter."}
        </p>
        <Button className="m-3 h-auto min-h-11 whitespace-normal" onClick={() => window.print()}>
          Print claim stub
        </Button>
      </DialogContent>
    </Dialog>
  );
}
