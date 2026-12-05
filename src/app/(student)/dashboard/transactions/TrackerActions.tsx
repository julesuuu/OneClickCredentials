"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
import { cancelApplication } from "../applications/actions";
import { cancelAppointment } from "../appointments/actions";
import { RescheduleDialog } from "./RescheduleDialog";

interface CancelProps {
  kind: "application" | "pickup appointment";
  id: string;
  reference: string;
}

export function CancelControl({ kind, id, reference }: CancelProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const isApplication = kind === "application";
  const label = `Cancel ${kind}`;

  async function confirm() {
    setPending(true);
    try {
      if (isApplication) await cancelApplication(id);
      else await cancelAppointment(id);
      toast.success(
        isApplication
          ? "Application cancelled"
          : "Pickup appointment cancelled",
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
        <Button className="min-h-11" variant="ghost" disabled={pending}>
          {pending ? "Cancelling…" : label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {label} for {reference}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isApplication
              ? "This cannot be undone. The application will stay in your history as cancelled."
              : "This releases your pickup slot. Your application will stay active."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep {kind}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={confirm}>
            {label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function ManagePickup({
  appointment,
  reference,
  documents,
}: {
  appointment: { id: string; date: Date; timeSlot: string };
  reference: string;
  documents: string;
}) {
  const [rescheduling, setRescheduling] = useState(false);
  return (
    <details>
      <summary className="w-fit cursor-pointer py-3 text-sm font-medium">
        Manage pickup
      </summary>
      <div className="flex flex-wrap gap-2">
        <Button
          className="min-h-11"
          variant="outline"
          onClick={() => setRescheduling(true)}
        >
          Reschedule pickup
        </Button>
        <CancelControl
          kind="pickup appointment"
          id={appointment.id}
          reference={reference}
        />
      </div>
      {rescheduling && (
        <RescheduleDialog
          appointment={appointment}
          documentSummary={documents}
          onOpenChange={setRescheduling}
        />
      )}
    </details>
  );
}
