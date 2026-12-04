"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { UploadWithUrl } from "@/components/upload/upload-with-url";

interface PaymentActionsProps {
  paymentId: string;
  documentRequestId: string;
  canPay: boolean;
  hasReceipt: boolean;
  receiptUrl?: string;
}

export function PaymentActions({
  paymentId,
  documentRequestId,
  canPay,
  hasReceipt,
  receiptUrl,
}: PaymentActionsProps) {
  const router = useRouter();
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [uploadUrl, setUploadUrl] = useState("");

  return (
    <div className="flex flex-wrap items-center gap-2 @4xl:justify-end @max-4xl:*:min-h-11">
      {receiptUrl && (
        <Button asChild size="sm" variant="ghost">
          <a href={receiptUrl} target="_blank" rel="noopener noreferrer">
            View Receipt
          </a>
        </Button>
      )}

      {canPay && (
        <Button asChild size="sm">
          <Link href={`/dashboard/applications/${documentRequestId}?step=payment`}>
            Pay
          </Link>
        </Button>
      )}

      <Dialog open={receiptOpen} onOpenChange={setReceiptOpen}>
        <DialogTrigger asChild>
          <Button size="sm" variant="outline">
            {hasReceipt ? "Replace Receipt" : "Upload Receipt"}
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload cash receipt</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Optional. Upload a photo or PDF of your receipt so an admin can
            verify your cash payment.
          </p>
          <UploadWithUrl
            endpoint="paymentProof"
            input={{ paymentId }}
            field={{
              state: { value: uploadUrl },
              handleChange: setUploadUrl,
            }}
            onUploadComplete={() => {
              toast.success("Receipt uploaded. An admin will verify it.");
              setReceiptOpen(false);
              router.refresh();
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
