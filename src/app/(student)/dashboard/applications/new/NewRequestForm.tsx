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
}

const MAX_DOCUMENTS = 10;

export function NewRequestForm({ documentTypes }: NewRequestFormProps) {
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
        router.push(`/dashboard/applications/${result.requestId}`);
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
      <div className="container mx-auto max-w-2xl py-10">
        <Card>
          <CardContent className="py-10 text-center">
            <FileText className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="text-lg font-semibold">
              No Document Types Available
            </h3>
            <p className="mt-2 text-muted-foreground">
              There are no active document types available for request at this
              time.
            </p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => router.push("/dashboard/applications")}
            >
              Back to Requests
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-3xl py-10">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">
          New Document Request
        </h1>
        <p className="mt-1 text-muted-foreground">
          Select one or more documents you need
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Select Documents</CardTitle>
            <CardDescription>
              Each document is one copy. Choose as many as you need.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2">
              {documentTypes.map((doc) => {
                const isSelected = selectedIds.includes(doc.id);
                return (
                  <button
                    key={doc.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggle(doc.id)}
                    className={`rounded-lg border-2 p-4 text-left transition-all ${
                      isSelected
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/50 hover:bg-muted/50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium">{doc.name}</span>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          isSelected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-muted-foreground/40"
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                      </span>
                    </div>
                    {doc.description && (
                      <p className="mt-1 text-sm text-muted-foreground">
                        {doc.description}
                      </p>
                    )}
                    <div className="mt-2 font-semibold text-primary">
                      ₱{doc.price.toLocaleString()}
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {selectedDocs.length > 0 && (
          <Card className="border-primary/20 bg-primary/5">
            <CardHeader>
              <CardTitle>Order Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {selectedDocs.map((doc) => (
                <div key={doc.id} className="flex justify-between">
                  <span className="text-muted-foreground">{doc.name}</span>
                  <span>₱{doc.price.toLocaleString()}</span>
                </div>
              ))}
              <Separator />
              <div className="flex justify-between text-lg font-semibold">
                <span>Total</span>
                <span className="text-primary">₱{total.toLocaleString()}</span>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="flex gap-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/dashboard/applications")}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="flex-1"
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
