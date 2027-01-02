"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CardFooter } from "@/components/ui/card";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cancelRequest } from "../requests/actions";
import { cancelAppointment } from "../appointments/actions";
import { RescheduleDialog } from "./RescheduleDialog";

type CancelProps =
  | { kind: "request"; id: string; reference: string; revision: number }
  | {
      kind: "pickup appointment";
      id: string;
      reference: string;
      expectedUpdatedAt: string;
      revision?: undefined;
    };

export function CancelControl(props: CancelProps) {
  const { kind, reference } = props;
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const focusRequestOnClose = useRef(false);
  const isRequest = kind === "request";
  const label = `Cancel ${kind}`;

  async function confirm() {
    // The pickup trigger is disabled during cancellation and removed on refresh.
    focusRequestOnClose.current = !isRequest;
    setPending(true);
    try {
      if (props.kind === "request")
        await cancelRequest(props.id, props.revision);
      else await cancelAppointment(props.id, props.expectedUpdatedAt);
      toast.success(
        isRequest ? "Request cancelled" : "Pickup appointment cancelled",
      );
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : `Could not cancel ${kind}.`,
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          className="min-h-11 w-full text-muted-foreground hover:text-destructive sm:min-h-9 @min-[38rem]/transactions:w-auto"
          variant="ghost"
          disabled={pending}
        >
          {pending ? "Cancelling…" : label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent
        className="grid-cols-[minmax(0,1fr)] max-w-[calc(100vw-2rem)] wrap-anywhere"
        onCloseAutoFocus={(event) => {
          if (!focusRequestOnClose.current) return;
          focusRequestOnClose.current = false;
          const link = document.getElementById(reference);
          if (link) {
            event.preventDefault();
            link.focus();
          }
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>
            {label} for {reference}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isRequest
              ? "This cannot be undone. The request will stay in your history as cancelled."
              : "This releases your pickup slot. Your request will stay active."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col-reverse sm:flex-col-reverse sm:justify-center">
          <AlertDialogCancel className="w-full whitespace-normal">
            Keep {kind}
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            className="w-full whitespace-normal"
            onClick={confirm}
          >
            {label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

interface Pickup {
  id: string;
  date: Date;
  timeSlot: string;
  updatedAt: Date;
}

// A refreshed request can lose all its actions, including the dialog trigger.
// Keep the warning on the request even when that happens.
export function TrackerFooter({
  reference,
  hasActions,
  pickup,
  documents,
  children,
}: {
  reference: string;
  hasActions: boolean;
  pickup: Pickup | null;
  documents: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [conflict, setConflict] = useState(false);
  // The dialog unmounts before the tracker receives the replacement booking.
  const [refreshing, startRefresh] = useTransition();
  const dismiss = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (conflict && !pickup && document.activeElement === document.body) {
      dismiss.current?.focus();
    }
  }, [conflict, pickup]);

  if (!hasActions && !conflict) return null;
  return (
    <CardFooter className="grid grid-cols-1 gap-2 bg-card p-4 @min-[38rem]/transactions:flex @min-[38rem]/transactions:flex-wrap sm:px-5 sm:py-3">
      {conflict && (
        <Alert className="basis-full">
          <AlertTitle>This pickup changed. Your changes weren’t saved.</AlertTitle>
          <AlertDescription>
            {refreshing
              ? "Refreshing pickup details…"
              : pickup
                ? "Check the current date and session above, then choose Reschedule pickup to try again."
                : "Check the pickup status above. This appointment can no longer be rescheduled."}
          </AlertDescription>
          <Button
            ref={dismiss}
            variant="outline"
            className="mt-2 justify-self-start"
            onClick={() => {
              setConflict(false);
              document.getElementById(reference)?.focus();
            }}
          >
            Dismiss
          </Button>
        </Alert>
      )}
      {children}
      {pickup && (
        <ManagePickup
          appointment={pickup}
          documents={documents}
          reference={reference}
          refreshing={refreshing}
          onRetry={() => setConflict(false)}
          onConflict={() => {
            setConflict(true);
            startRefresh(() => router.refresh());
          }}
        />
      )}
    </CardFooter>
  );
}

function ManagePickup({
  appointment,
  reference,
  documents,
  refreshing,
  onRetry,
  onConflict,
}: {
  appointment: Pickup;
  reference: string;
  documents: string;
  refreshing: boolean;
  onRetry: () => void;
  onConflict: () => void;
}) {
  // Keep the displayed booking and its version together across router refreshes.
  const [rescheduling, setRescheduling] = useState<typeof appointment | null>(null);
  const changeOpen = (open: boolean) => {
    if (open && refreshing) return;
    if (open) onRetry();
    setRescheduling(open ? appointment : null);
  };
  return (
    <>
      <Dialog open={!!rescheduling} onOpenChange={changeOpen}>
        <DialogTrigger asChild>
          <Button className="min-h-11 sm:min-h-9" variant="outline" aria-disabled={refreshing}>
            Reschedule pickup
          </Button>
        </DialogTrigger>
        {rescheduling && (
          <RescheduleDialog
            appointment={rescheduling}
            documentSummary={documents}
            onConflict={onConflict}
            onOpenChange={changeOpen}
          />
        )}
      </Dialog>
      <CancelControl
        key={appointment.updatedAt.toISOString()}
        kind="pickup appointment"
        id={appointment.id}
        expectedUpdatedAt={appointment.updatedAt.toISOString()}
        reference={reference}
      />
    </>
  );
}
