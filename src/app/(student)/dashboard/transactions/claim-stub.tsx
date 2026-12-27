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
  pickup: string;
}

export function ClaimStub({
  reference, student, studentNumber, documents, amount, payment, pickup,
}: ClaimStubProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button className="min-h-11" aria-label={`View claim stub for ${reference}`}>
          <QrCode aria-hidden /> View claim stub
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 wrap-anywhere">
        <DialogHeader className="px-6 pt-6 text-center sm:text-center">
          <DialogTitle className="px-6">Document claim stub</DialogTitle>
          <DialogDescription>OneClick Credentials · Ready for pickup</DialogDescription>
        </DialogHeader>
        <div className="grid justify-items-center gap-2 px-4 py-4">
          <div className="rounded-lg bg-white p-7">
            <QRCode value={reference} size={144} level="M" title="Request reference" />
          </div>
          <p className="font-mono text-lg font-semibold tracking-wide">{reference}</p>
        </div>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 border-t border-dashed px-5 py-4 text-sm [&_dd]:text-right [&_dd]:font-medium [&_dt]:text-muted-foreground">
          <dt>Student</dt><dd>{student}</dd>
          <dt>Student no.</dt><dd>{studentNumber}</dd>
          <dt>Documents</dt>
          <dd>{documents.map((name, i) => <div key={i}>{name}</div>)}</dd>
          <dt>Payment</dt><dd>₱{amount.toLocaleString("en-PH")} · {payment}</dd>
          <dt>Pickup</dt><dd>{pickup}</dd>
        </dl>
        <p className="bg-secondary px-5 py-4 text-center text-sm font-medium">
          Show this stub and a valid ID at the registrar counter.
        </p>
      </DialogContent>
    </Dialog>
  );
}
