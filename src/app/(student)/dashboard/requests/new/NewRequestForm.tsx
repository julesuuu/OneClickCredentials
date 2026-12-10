"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { createDocumentRequest } from "../actions";
import { toast } from "sonner";
import { Check, FileText, Loader2 } from "lucide-react";

interface DocumentType {
  id: string;
  name: string;
  description: string | null;
  price: number;
}

interface NewRequestFormProps {
  documentTypes: DocumentType[];
  blockedDocumentTypeIds: string[];
}

const MAX_DOCUMENTS = 10;

export function NewRequestForm({
  documentTypes,
  blockedDocumentTypeIds,
}: NewRequestFormProps) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const submittingRef = React.useRef(false);
  const submitTokenRef = React.useRef<string | null>(null);

  const selectedDocs = selectedIds
    .map((id) => documentTypes.find((doc) => doc.id === id))
    .filter((doc): doc is DocumentType => Boolean(doc));
  const total = selectedDocs.reduce((sum, doc) => sum + doc.price, 0);

  const toggle = (id: string) => {
    if (blockedDocumentTypeIds.includes(id)) {
      toast.error("This document already has an active request.");
      return;
    }
    if (!selectedIds.includes(id) && selectedIds.length >= MAX_DOCUMENTS) {
      toast.error(`You can select up to ${MAX_DOCUMENTS} documents`);
      return;
    }
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) return;

    if (selectedIds.length === 0) {
      toast.error("Select at least one document");
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      if (!submitTokenRef.current) {
        submitTokenRef.current = crypto.randomUUID();
      }

      const formData = new FormData();
      selectedIds.forEach((id) => formData.append("documentTypeId", id));
      formData.append("submitToken", submitTokenRef.current);

      const result = await createDocumentRequest(formData);
      if (result.success) {
        // A received response means this submit attempt is settled. Clear the
        // token so a later submit is treated as a new order.
        submitTokenRef.current = null;
        router.push(`/dashboard/requests/${result.requestId}`);
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to create request",
      );
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (documentTypes.length === 0) {
    return (
      <div className="mx-auto max-w-2xl">
        <Card>
          <CardContent className="py-12 text-center">
            <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-full bg-muted">
              <FileText className="size-5 text-muted-foreground" />
            </div>
            <h3 className="text-base font-semibold">
              No Document Types Available
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              There are no active document types available at this time.
            </p>
            <Button
              variant="outline"
              className="mt-5 min-h-11 sm:min-h-9"
              onClick={() => router.push("/dashboard/transactions")}
            >
              Back to Transactions
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          New Request
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Select one or more documents to request from the registrar.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <Card>
          <CardHeader className="border-b border-border/70 pb-4">
            <CardTitle>Select Documents</CardTitle>
            <CardDescription>
              Each selection adds one copy. You can request up to{" "}
              {MAX_DOCUMENTS} documents per submission.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="grid gap-3 sm:grid-cols-2">
              {documentTypes.map((doc) => {
                const isSelected = selectedIds.includes(doc.id);
                const isBlocked = blockedDocumentTypeIds.includes(doc.id);
                return (
                  <button
                    key={doc.id}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={isBlocked}
                    onClick={() => toggle(doc.id)}
                    className={`group flex flex-col justify-between rounded-lg border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                      isBlocked
                        ? "cursor-not-allowed border-border bg-muted/40 opacity-60"
                        : isSelected
                        ? "border-primary bg-primary/[0.04] ring-1 ring-primary/25"
                        : "border-border bg-card hover:border-foreground/25 hover:bg-muted/35"
                    }`}
                  >
                    <div className="w-full">
                      <div className="flex items-start justify-between gap-2.5">
                        <span className="text-sm font-semibold leading-snug text-foreground">
                          {doc.name}
                        </span>
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            isSelected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-muted-foreground/35 bg-background group-hover:border-muted-foreground/60"
                          }`}
                        >
                          {isSelected && <Check className="h-3 w-3" />}
                        </span>
                      </div>
                      {isBlocked && (
                        <p className="mt-1.5 text-xs font-medium text-muted-foreground">
                          Already active in another request
                        </p>
                      )}
                      {doc.description && (
                        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                          {doc.description}
                        </p>
                      )}
                    </div>
                    <div className="mt-3 border-t border-border/60 pt-2.5 font-mono text-sm font-semibold tabular-nums text-foreground">
                      ₱{doc.price.toLocaleString()}
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {selectedDocs.length > 0 && (
          <Card className="border-primary/25">
            <CardHeader className="border-b border-border/70 pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm font-semibold">
                  Order Summary
                </CardTitle>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {selectedDocs.length}{" "}
                  {selectedDocs.length === 1 ? "item" : "items"}
                </span>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5 pt-1">
              {selectedDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-baseline justify-between gap-4 text-sm"
                >
                  <span className="text-muted-foreground">{doc.name}</span>
                  <span className="shrink-0 font-mono tabular-nums text-foreground">
                    ₱{doc.price.toLocaleString()}
                  </span>
                </div>
              ))}
              <Separator />
              <div className="flex items-baseline justify-between pt-0.5">
                <span className="text-sm font-semibold">Total due</span>
                <span className="font-mono text-lg font-bold tabular-nums text-primary-text">
                  ₱{total.toLocaleString()}
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 sm:min-h-10"
            onClick={() => router.push("/dashboard/transactions")}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="min-h-11 flex-1 sm:min-h-10"
            disabled={selectedIds.length === 0 || isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Submitting...
              </>
            ) : selectedDocs.length > 0 ? (
              `Submit Request · ₱${total.toLocaleString()}`
            ) : (
              "Submit Request"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
