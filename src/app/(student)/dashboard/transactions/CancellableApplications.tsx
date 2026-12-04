"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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

export interface CancellableApplication {
  id: string;
  referenceNumber: string;
  documentSummary: string;
  totalPrice: number;
  createdAt: Date;
}

interface CancellableApplicationsProps {
  applications: CancellableApplication[];
}

export function CancellableApplications({
  applications,
}: CancellableApplicationsProps) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);

  async function handleCancel(id: string) {
    setPendingId(id);

    try {
      await cancelApplication(id);
      toast.success("Application cancelled");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to cancel application",
      );
    } finally {
      setPendingId(null);
    }
  }

  return (
    <Card>
      <CardContent className="divide-y p-0">
        {applications.map((application) => (
          <div
            key={application.id}
            className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 wrap-anywhere">
              <p className="font-mono text-xs text-muted-foreground">
                {application.referenceNumber}
              </p>
              <p className="font-medium">{application.documentSummary}</p>
              <p className="text-sm text-muted-foreground">
                ₱{application.totalPrice.toLocaleString()} ·{" "}
                {format(new Date(application.createdAt), "MMM d, yyyy")}
              </p>
            </div>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="destructive"
                  size="sm"
                  aria-label={`Cancel application ${application.referenceNumber}`}
                  disabled={pendingId !== null}
                >
                  {pendingId === application.id
                    ? "Cancelling..."
                    : "Cancel application"}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    Cancel {application.referenceNumber}?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    This cannot be undone. The application will stay in your
                    history as cancelled.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep application</AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    onClick={() => handleCancel(application.id)}
                  >
                    Cancel application
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
