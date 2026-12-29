"use client";

import { format } from "date-fns";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import type {
  ClosureDecision,
  ClosureReview,
} from "../appointments/close-date";

interface ClosureDialogProps {
  review: ClosureReview & { day: Date; changed: boolean };
  pending: boolean;
  canReopen: boolean;
  dismiss: () => void;
  confirm: (choice: ClosureDecision) => void;
}

export function ClosureDialog({
  review,
  pending,
  canReopen,
  dismiss,
  confirm,
}: ClosureDialogProps) {
  const { day, changed, count, students, version, closed } = review;
  const [mode, setMode] = useState(closed ? "" : "keep");
  const cancel = mode === "cancel";
  const [reason, setReason] = useState("");
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) dismiss();
      }}
    >
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md"
        showCloseButton={!pending}
      >
        <DialogHeader>
          <DialogTitle>
            {closed
              ? `Pickups on ${format(day, "PPP")}`
              : `Close ${format(day, "PPP")}?`}
          </DialogTitle>
          <DialogDescription>
            {closed && "Closed to new bookings. "}
            {count} scheduled {count === 1 ? "pickup" : "pickups"} for{" "}
            {students} {students === 1 ? "student" : "students"}.
          </DialogDescription>
        </DialogHeader>
        {changed && (
          <p role="alert">
            Bookings changed. Review the updated totals before confirming.
          </p>
        )}
        <RadioGroup
          aria-label="Existing appointments"
          disabled={pending}
          value={mode}
          onValueChange={setMode}
        >
          {(!closed || canReopen) && (
            <Label className="items-start rounded-lg border p-3 has-checked:border-primary">
              <RadioGroupItem value={closed ? "reopen" : "keep"} />
              <span>
                {closed
                  ? "Reopen for new bookings"
                  : "Close to new bookings only"}
                <span className="mt-1 block font-normal leading-snug text-muted-foreground">
                  Students can still come for their scheduled pickups.
                </span>
              </span>
            </Label>
          )}
          <Label className="items-start rounded-lg border p-3 has-checked:border-destructive">
            <RadioGroupItem value="cancel" />
            <span>
              {closed
                ? "Cancel remaining pickups"
                : "Close and cancel scheduled pickups"}
              <span className="mt-1 block font-normal leading-snug text-muted-foreground">
                {closed && "The date stays closed. "}
                Notify students to rebook. Requests and payments stay unchanged.
              </span>
            </span>
          </Label>
        </RadioGroup>
        {cancel && (
          <div className="space-y-2">
            <Label htmlFor="closure-reason">Reason shared with students</Label>
            <Textarea
              id="closure-reason"
              required
              maxLength={500}
              disabled={pending}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={dismiss}>
            Go back
          </Button>
          <Button
            variant={cancel ? "destructive" : "default"}
            disabled={pending || !mode || (cancel && !reason.trim())}
            onClick={() =>
              confirm(
                cancel
                  ? { mode: "cancel", version, reason: reason.trim() }
                  : { mode: closed ? "reopen" : "keep", version },
              )
            }
          >
            {pending
              ? "Saving…"
              : cancel
                ? `${closed ? "Cancel" : "Close and cancel"} ${count} pickup${count === 1 ? "" : "s"}`
                : closed
                  ? mode
                    ? "Reopen date"
                    : "Confirm"
                  : "Close date"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
