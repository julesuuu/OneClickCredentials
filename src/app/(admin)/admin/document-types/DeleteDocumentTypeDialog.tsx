"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { deleteDocumentType, toggleDocumentTypeActive } from "./actions";
import type { DocumentTypeRow } from "./types";

interface DeleteDocumentTypeDialogProps {
  documentType: DocumentTypeRow | null;
  onOpenChange: (open: boolean) => void;
}

export function DeleteDocumentTypeDialog({
  documentType,
  onOpenChange,
}: DeleteDocumentTypeDialogProps) {
  const queryClient = useQueryClient();
  const [error, setError] = React.useState<string | null>(null);
  const isInUse = (documentType?.requestCount ?? 0) > 0;

  const close = () => {
    setError(null);
    onOpenChange(false);
  };

  const deleteMutation = useMutation({
    mutationFn: () => deleteDocumentType(documentType!.id),
    onSuccess: (result) => {
      if (!result.success) {
        setError(result.error);
        return;
      }

      queryClient.invalidateQueries({ queryKey: ["documentTypes"] });
      toast.success(`${documentType!.name} deleted`);
      close();
    },
    onError: (mutationError: Error) => {
      setError(mutationError.message);
    },
  });

  const disableMutation = useMutation({
    mutationFn: () => toggleDocumentTypeActive(documentType!.id, false),
    onSuccess: (result) => {
      if (!result.success) {
        setError(result.error);
        return;
      }

      queryClient.invalidateQueries({ queryKey: ["documentTypes"] });
      toast.success(
        `${documentType!.name} is now inactive — hidden from new requests`,
      );
      close();
    },
    onError: (mutationError: Error) => {
      setError(mutationError.message);
    },
  });

  const isPending = deleteMutation.isPending || disableMutation.isPending;

  return (
    <AlertDialog open={Boolean(documentType)} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isInUse
              ? `“${documentType?.name}” is used by ${
                  documentType?.requestCount
                } ${documentType?.requestCount === 1 ? "request" : "requests"}`
              : `Delete “${documentType?.name}”?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isInUse
              ? "Students who already requested it keep their record and the price they were charged, but it cannot be deleted. Disable it to hide it from new requests."
              : "This removes it from the student catalogue for good. It cannot be undone."}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>
            {isInUse ? "Keep it" : "Cancel"}
          </AlertDialogCancel>
          {isInUse ? (
            <AlertDialogAction
              disabled={isPending}
              onClick={(event) => {
                event.preventDefault();
                disableMutation.mutate();
              }}
            >
              {disableMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              Disable instead
            </AlertDialogAction>
          ) : (
            <AlertDialogAction
              variant="destructive"
              disabled={isPending}
              onClick={(event) => {
                event.preventDefault();
                deleteMutation.mutate();
              }}
            >
              {deleteMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              Delete permanently
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
