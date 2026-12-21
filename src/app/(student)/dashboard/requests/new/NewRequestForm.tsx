"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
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

export function NewRequestForm({
  documentTypes,
  blockedDocumentTypeIds,
}: NewRequestFormProps) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState("");
  const submittingRef = React.useRef(false);
  const submitTokenRef = React.useRef<string | null>(null);

  const selectedDocs = selectedIds
    .map((id) => documentTypes.find((doc) => doc.id === id))
    .filter((doc): doc is DocumentType => Boolean(doc));
  const total = selectedDocs.reduce((sum, doc) => sum + doc.price, 0);

  const toggle = (id: string) => {
    if (submittingRef.current) return;
    setSubmitError("");
    if (blockedDocumentTypeIds.includes(id)) {
      toast.error("This document already has an active request.");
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
      const message = "Select at least one document.";
      setSubmitError(message);
      toast.error(message);
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError("");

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
      const message =
        error instanceof Error ? error.message : "Failed to create request";
      setSubmitError(message);
      toast.error(message);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const noDocuments = documentTypes.length === 0;
  if (noDocuments || documentTypes.every((doc) => blockedDocumentTypeIds.includes(doc.id))) {
    return (
      <div className="mx-auto max-w-2xl">
        <Card>
          <CardContent className="py-12 text-center">
            <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-full bg-muted">
              <FileText className="size-5 text-muted-foreground" />
            </div>
            <h1 className="text-base font-semibold">
              {noDocuments ? "No documents available" : "All documents already requested"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {noDocuments
                ? "There are no active document types available at this time."
                : "You already have active requests for every available document. Check their status in Transactions."}
            </p>
            <Button asChild variant="outline" className="mt-5 min-h-11 sm:min-h-9">
              <Link href="/dashboard/transactions">Track requests</Link>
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
          Request documents
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Select one or more documents to request from the registrar.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <p className="sr-only" role="status" aria-live="polite">
            {isSubmitting
              ? "Submitting your request."
              : selectedDocs.length === 0
            ? "No documents selected."
            : `${selectedDocs.length} ${selectedDocs.length === 1 ? "document" : "documents"} selected. Total due ₱${total.toLocaleString()}.`}
        </p>
        <Card className="@container">
          <CardHeader className="border-b border-border/70 pb-4">
            <CardTitle as="h2" id="document-selection-heading">Select Documents</CardTitle>
          </CardHeader>
          <CardContent>
            <fieldset aria-labelledby="document-selection-heading">
              <legend className="sr-only">Documents to include in this request</legend>
              <div className="grid gap-3 @min-[32rem]:grid-cols-2">
              {documentTypes.map((doc) => {
                const isSelected = selectedIds.includes(doc.id);
                const isBlocked = blockedDocumentTypeIds.includes(doc.id);
                return (
                  <button
                    key={doc.id}
                    type="button"
                    aria-pressed={isSelected}
                    aria-describedby={isBlocked ? `blocked-${doc.id}` : undefined}
                    disabled={isBlocked || isSubmitting}
                    onClick={() => toggle(doc.id)}
                    className={`group flex min-w-0 flex-col justify-between rounded-lg border p-4 text-left wrap-anywhere transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                      isBlocked
                        ? "cursor-not-allowed border-dashed border-border bg-secondary text-muted-foreground"
                        : isSelected
                        ? "border-sidebar-primary bg-sidebar-primary/5 ring-1 ring-sidebar-primary"
                        : "border-border bg-card hover:border-input hover:bg-secondary"
                    }`}
                  >
                    <div className="w-full">
                      <div className="flex items-start justify-between gap-2.5">
                        <span className="text-[0.9375rem] font-semibold leading-5">
                          {doc.name}
                        </span>
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            isSelected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input bg-card group-hover:border-sidebar-primary"
                          }`}
                        >
                          {isSelected && <Check className="h-3 w-3" />}
                        </span>
                      </div>
                      {isBlocked && (
                        <p id={`blocked-${doc.id}`} className="mt-1.5 text-xs font-medium text-muted-foreground">
                          Already active in another request
                        </p>
                      )}
                      {doc.description && (
                        <p className="mt-1.5 text-[0.8125rem] leading-5 text-muted-foreground">
                          {doc.description}
                        </p>
                      )}
                    </div>
                    <div className="mt-4 text-base font-semibold tabular-nums">
                      ₱{doc.price.toLocaleString()}
                    </div>
                  </button>
                );
              })}
              </div>
            </fieldset>
          </CardContent>
        </Card>

        {selectedDocs.length > 0 && (
          <Card className="border-primary/25">
            <CardHeader className="border-b border-border/70 pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle as="h2" className="text-sm font-semibold">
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
                  <span className="wrap-anywhere text-muted-foreground">{doc.name}</span>
                  <span className="shrink-0 tabular-nums text-foreground">
                    ₱{doc.price.toLocaleString()}
                  </span>
                </div>
              ))}
              <Separator />
              <div className="flex items-baseline justify-between border-t pt-3">
                <span className="text-sm font-semibold">Total due</span>
                <span className="text-lg font-semibold tabular-nums">
                  ₱{total.toLocaleString()}
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        {submitError && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 px-3 py-2 text-sm text-destructive-text"
          >
            {submitError}
          </p>
        )}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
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
            ) : (
              "Submit Request"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
