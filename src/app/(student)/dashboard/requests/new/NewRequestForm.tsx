"use client";

import { Check, FileText, Loader2 } from "lucide-react";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { authClient } from "@/lib/auth-client";
import { confirmRequest, type Confirmation } from "../actions";
import { readDraft, writeDraft, type Draft } from "./draft";
import { PaymentChoices, availableChannel } from "./PaymentChoices";

interface DocumentType {
  id: string;
  name: string;
  description: string | null;
  price: number;
}

interface NewRequestFormProps {
  studentId: string;
  documentTypes: DocumentType[];
  blockedDocumentTypeIds: string[];
}

interface ReviewState {
  draft: Draft | null;
  reviewing: boolean;
  channel: Confirmation["channel"] | null;
  prices: Confirmation["prices"];
  busy: boolean;
  message: string;
  savedPath: string | null;
}

function selectedDocuments(state: ReviewState, documents: DocumentType[]) {
  return (state.draft?.documentIds ?? []).flatMap((id) => {
    const doc = documents.find((item) => item.id === id);
    return doc ? [{ ...doc, price: state.prices[id] ?? doc.price }] : [];
  });
}

// The busy guard must change synchronously, even between clicks in one render.
export function createReview(
  studentId: string,
  navigate: (url: string) => void,
) {
  const initial: ReviewState = {
    draft: null,
    reviewing: false,
    channel: null,
    prices: {},
    busy: false,
    message: "",
    savedPath: null,
  };
  let state = initial;
  let detached = false;
  const listeners = new Set<() => void>();
  function update(change: Partial<ReviewState>) {
    state = { ...state, ...change };
    listeners.forEach((notify) => notify());
  }
  return {
    snapshot: () => state,
    subscribe(notify: () => void) {
      detached = false;
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
        detached = listeners.size === 0;
      };
    },
    restore(available: string[]) {
      if (state.busy || state.savedPath) return;
      const stored = readDraft(studentId);
      if (!stored) return;
      const documentIds = stored.documentIds.filter((id) =>
        available.includes(id),
      );
      if (documentIds.length === stored.documentIds.length) {
        update({ draft: stored });
        return;
      }
      const draft = documentIds.length ? { ...stored, documentIds } : null;
      writeDraft(studentId, draft);
      update({
        ...initial,
        draft,
        message:
          "Some documents are unavailable or already requested. We removed them from your draft.",
      });
    },
    toggle(id: string) {
      if (state.busy || state.reviewing) return;
      const ids = state.draft?.documentIds ?? [];
      const documentIds = ids.includes(id)
        ? ids.filter((item) => item !== id)
        : [...ids, id];
      const draft = documentIds.length
        ? {
            documentIds,
            submitToken: state.draft?.submitToken ?? crypto.randomUUID(),
          }
        : null;
      writeDraft(studentId, draft);
      update({ draft, message: "" });
    },
    discard() {
      if (state.busy) return;
      writeDraft(studentId, null);
      update(initial);
    },
    proceed() {
      if (state.draft && !state.busy) update({ reviewing: true, message: "" });
    },
    edit() {
      if (!state.busy) update({ reviewing: false, channel: null, message: "" });
    },
    choose(channel: Confirmation["channel"]) {
      if (state.reviewing && !state.busy) update({ channel });
    },
    async confirm(documents: DocumentType[]) {
      const { draft, reviewing, channel, busy } = state;
      if (!draft || !reviewing || !channel || busy) return;
      const selected = selectedDocuments(state, documents);
      const amount = selected.reduce((sum, doc) => sum + doc.price, 0);
      if (
        selected.length !== draft.documentIds.length ||
        !availableChannel(amount, channel)
      )
        return;
      update({ busy: true, message: "" });
      try {
        const result = await confirmRequest({
          ...draft,
          channel,
          prices: Object.fromEntries(
            selected.map(({ id, price }) => [id, price]),
          ),
        });
        // A sign-out or account switch can finish before this response.
        if (readDraft(studentId)?.submitToken !== draft.submitToken) {
          update(initial);
          return;
        }
        if ("review" in result) {
          update({
            busy: false,
            prices: result.review,
            channel: null,
            message:
              "Fees have changed. Review the new total and choose a payment method again.",
          });
          return;
        }
        writeDraft(studentId, null);
        const step =
          channel === "CASH" ? "appointment" : "payment&checkout=failed";
        const savedPath = `/dashboard/requests/${result.requestId}?step=${step}`;
        update({ ...initial, savedPath });
        if (!detached) navigate(result.checkoutUrl ?? savedPath);
      } catch (error) {
        update({
          busy: false,
          message:
            error instanceof Error
              ? error.message
              : "Could not confirm. Check Transactions before trying again.",
        });
      }
    },
  };
}

export function NewRequestForm(props: NewRequestFormProps) {
  const { data, isPending, error } = authClient.useSession();
  const verified = !isPending && !error && data?.user.id === props.studentId;
  if (!isPending && !verified) {
    return (
      <p role="alert">
        We couldn’t verify your student account. Refresh the page to continue.
      </p>
    );
  }
  return (
    <StudentForm
      key={verified ? props.studentId : ""}
      {...props}
      verified={verified}
    />
  );
}

function StudentForm({
  studentId,
  documentTypes,
  blockedDocumentTypeIds,
  verified,
}: NewRequestFormProps & { verified: boolean }) {
  const router = useRouter();
  const heading = React.useRef<HTMLHeadingElement>(null);
  const [review] = React.useState(() =>
    createReview(studentId, (url) => {
      if (url.startsWith("/")) router.replace(url);
      else window.location.replace(url);
    }),
  );
  const state = React.useSyncExternalStore(
    review.subscribe,
    review.snapshot,
    review.snapshot,
  );
  React.useEffect(() => {
    if (verified)
      review.restore(
        documentTypes
          .filter((doc) => !blockedDocumentTypeIds.includes(doc.id))
          .map((doc) => doc.id),
      );
  }, [review, verified, documentTypes, blockedDocumentTypeIds]);

  const { reviewing, busy: isSubmitting, channel, message, savedPath } = state;
  const selectedIds = state.draft?.documentIds ?? [];
  const selectedDocs = selectedDocuments(state, documentTypes);
  const total = selectedDocs.reduce((sum, doc) => sum + doc.price, 0);
  if (savedPath)
    return (
      <div className="space-y-3">
        <p role="status">Your request was saved.</p>
        <Button asChild>
          <Link href={savedPath}>Open saved request</Link>
        </Button>
      </div>
    );

  const noDocuments = documentTypes.length === 0;
  if (
    noDocuments ||
    documentTypes.every((doc) => blockedDocumentTypeIds.includes(doc.id))
  ) {
    return (
      <div className="mx-auto max-w-2xl">
        <Card>
          <CardContent className="py-12 text-center">
            {message && <p role="status">{message}</p>}
            <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-full bg-primary/10">
              <FileText className="size-5 text-primary" />
            </div>
            <h1 className="text-base font-semibold">
              {noDocuments
                ? "No documents available"
                : "All documents already requested"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {noDocuments
                ? "There are no active document types available at this time."
                : "You already have active requests for every available document. Check their status in Transactions."}
            </p>
            <Button asChild className="mt-5 min-h-11 sm:min-h-9">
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
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-2xl font-bold tracking-tight sm:text-3xl"
        >
          {reviewing ? "Review and pay" : "Request documents"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {reviewing
            ? "Check your documents and fees before confirming."
            : "Select one or more documents to request from the registrar."}
        </p>
      </div>

      <div className="space-y-5">
        <p className="sr-only" role="status" aria-live="polite">
          {isSubmitting
            ? "Submitting your request."
            : selectedDocs.length === 0
              ? "No documents selected."
              : `${selectedDocs.length} ${selectedDocs.length === 1 ? "document" : "documents"} selected. Total due ₱${total.toLocaleString()}.`}
        </p>
        {!reviewing && (
          <Card className="@container">
            <CardHeader className="border-b border-border/70 pb-4">
              <CardTitle as="h2" id="document-selection-heading">
                Select Documents
              </CardTitle>
            </CardHeader>
            <CardContent>
              <fieldset aria-labelledby="document-selection-heading">
                <legend className="sr-only">
                  Documents to include in this request
                </legend>
                <div className="grid gap-3 @min-[32rem]:grid-cols-2">
                  {documentTypes.map((doc) => {
                    const isSelected = selectedIds.includes(doc.id);
                    const isBlocked = blockedDocumentTypeIds.includes(doc.id);
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        aria-pressed={isSelected}
                        aria-describedby={
                          isBlocked ? `blocked-${doc.id}` : undefined
                        }
                        disabled={!verified || isBlocked || isSubmitting}
                        onClick={() => review.toggle(doc.id)}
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
                            <p
                              id={`blocked-${doc.id}`}
                              className="mt-1.5 text-xs font-medium text-muted-foreground"
                            >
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
                          ₱
                          {(state.prices[doc.id] ?? doc.price).toLocaleString()}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </CardContent>
          </Card>
        )}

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
                  <span className="wrap-anywhere text-muted-foreground">
                    {doc.name}
                  </span>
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

        {reviewing && (
          <Card>
            <CardHeader className="border-b border-border/70 pb-4">
              <CardTitle as="h2">How would you like to pay?</CardTitle>
            </CardHeader>
            <CardContent>
              <fieldset disabled={isSubmitting}>
                <PaymentChoices
                  amount={total}
                  value={channel}
                  onChange={review.choose}
                />
              </fieldset>
            </CardContent>
          </Card>
        )}
        {message && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 px-3 py-2 text-sm text-destructive-text"
          >
            {message}
          </p>
        )}
        {reviewing && (
          <p className="text-sm text-muted-foreground">
            Confirming creates an official request.{" "}
            {channel === "CASH"
              ? "You won’t be able to change these documents. Pay at the cashier when you collect them."
              : "Online payments are processed by Xendit."}
          </p>
        )}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            className="min-h-11 sm:min-h-10"
            onClick={() => {
              review.discard();
              router.push("/dashboard/transactions");
            }}
          >
            {selectedIds.length ? "Discard draft" : "Cancel"}
          </Button>
          {reviewing && (
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => {
                review.edit();
                heading.current?.focus();
              }}
            >
              Edit documents
            </Button>
          )}
          <Button
            key={reviewing ? "confirm" : "continue"}
            type="button"
            onClick={
              reviewing
                ? () => review.confirm(documentTypes)
                : () => {
                    review.proceed();
                    heading.current?.focus();
                  }
            }
            className="min-h-11 flex-1 sm:min-h-10"
            disabled={
              !verified ||
              selectedIds.length === 0 ||
              isSubmitting ||
              (reviewing && (!channel || !availableChannel(total, channel)))
            }
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Submitting...
              </>
            ) : !reviewing ? (
              "Continue to payment"
            ) : channel === "CASH" ? (
              "Confirm cash at pickup"
            ) : channel ? (
              "Proceed to online checkout"
            ) : (
              "Select a payment method"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
