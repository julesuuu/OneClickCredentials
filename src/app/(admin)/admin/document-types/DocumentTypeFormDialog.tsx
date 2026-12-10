"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { createDocumentType, updateDocumentType } from "./actions";
import { Price } from "./price";
import { type DocumentTypeRow } from "./types";

interface DocumentTypeFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentType?: DocumentTypeRow | null;
}

export function DocumentTypeFormDialog({
  open,
  onOpenChange,
  documentType,
}: DocumentTypeFormDialogProps) {
  const isEdit = Boolean(documentType);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit document type" : "Add document type"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Changes apply to new requests. Requests already filed keep the price they were charged."
              : "Students can request this document as soon as it is active."}
          </DialogDescription>
        </DialogHeader>
        <DocumentTypeForm
          key={documentType?.id ?? "new"}
          documentType={documentType}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function DocumentTypeForm({
  documentType,
  onDone,
}: {
  documentType?: DocumentTypeRow | null;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = React.useState(documentType?.name ?? "");
  const [description, setDescription] = React.useState(
    documentType?.description ?? "",
  );
  const [price, setPrice] = React.useState(
    documentType ? String(documentType.price) : "",
  );
  const [isActive, setIsActive] = React.useState(
    documentType?.isActive ?? true,
  );
  const [error, setError] = React.useState<string | null>(null);
  const nameRef = React.useRef<HTMLInputElement>(null);
  const priceRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    // Editing a fee is the common case: land on the price, not the name,
    // so typing over the old value cannot silently rename the document type.
    const target = documentType ? priceRef.current : nameRef.current;
    target?.focus();
    if (documentType) target?.select();
  }, [documentType]);

  const mutation = useMutation({
    mutationFn: (formData: FormData) =>
      documentType
        ? updateDocumentType(formData)
        : createDocumentType(formData),
    onSuccess: (result) => {
      if (!result.success) {
        setError(result.error);
        return;
      }

      queryClient.invalidateQueries({ queryKey: ["documentTypes"] });
      toast.success(
        documentType
          ? `${name} updated`
          : `${name} added to the document catalogue`,
      );
      onDone();
    },
    onError: (mutationError: Error) => {
      setError(mutationError.message);
    },
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const formData = new FormData();
    formData.append("name", name.trim());
    formData.append("description", description.trim());
    formData.append("price", price.trim());
    formData.append("isActive", String(isActive));

    if (documentType) {
      formData.append("id", documentType.id);
    }

    mutation.mutate(formData);
  };

  const parsedPrice = Number(price);
  const previewPrice = Number.isFinite(parsedPrice) ? parsedPrice : 0;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="document-type-name">Name</Label>
        <Input
          id="document-type-name"
          ref={nameRef}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Transcript of Records"
          maxLength={80}
          autoComplete="off"
          required
          aria-describedby="document-type-name-hint"
        />
        <p id="document-type-name-hint" className="text-xs text-muted-foreground">
          How students will see it in the request form.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="document-type-description">Student description</Label>
        <Textarea
          id="document-type-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="What this document proves, and who usually needs it."
          rows={3}
          maxLength={500}
          aria-describedby="document-type-description-hint"
        />
        <p
          id="document-type-description-hint"
          className="text-xs text-muted-foreground"
        >
          Shown to students under this document. Leave it blank to hide it.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="document-type-price">Price per copy (₱)</Label>
        <div className="relative">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-sm text-muted-foreground"
          >
            ₱
          </span>
          <Input
            id="document-type-price"
            ref={priceRef}
            type="number"
            inputMode="numeric"
            step="1"
            min="0"
            max="500000"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            placeholder="150"
            required
            className="pl-7 font-mono tabular-nums [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            aria-describedby="document-type-price-hint"
          />
        </div>
        <p id="document-type-price-hint" className="text-xs text-muted-foreground">
          Whole pesos, charged once per copy.
        </p>
      </div>

      <div className="flex items-start justify-between gap-4 rounded-lg border bg-muted/30 p-3">
        <div className="space-y-1">
          <Label htmlFor="document-type-active">Active</Label>
          <p className="text-xs text-muted-foreground">
            {isActive
              ? "Students can request this document."
              : "Hidden from new requests. Filed requests are unaffected."}
          </p>
        </div>
        <Switch
          id="document-type-active"
          checked={isActive}
          onCheckedChange={setIsActive}
          className="data-checked:bg-foreground! after:-inset-y-3.5"
        />
      </div>

      <div className="rounded-lg border border-dashed p-3">
        <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
          Student preview
        </p>
        <div className="mt-1 flex items-baseline justify-between gap-3">
          <span className="text-sm font-semibold">
            {name.trim() || "Document name"}
          </span>
          <span className="text-sm">
            <Price value={price.trim() ? previewPrice : null} />
          </span>
        </div>
        {description.trim() ? (
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
            {description.trim()}
          </p>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={onDone}
          disabled={mutation.isPending}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          {documentType ? "Save changes" : "Add document type"}
        </Button>
      </div>
    </form>
  );
}
