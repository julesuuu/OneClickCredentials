"use client";

import { Check, CheckCircle2, FileText, Loader2 } from "lucide-react";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { FlowStepIndicator } from "@/components/dashboard/flow-step-indicator";
import { authClient } from "@/lib/auth-client";
import {
  confirmRequest,
  lookupConfirmation,
  type Confirmation,
} from "../actions";
import type { SavedDestination } from "@/lib/request-confirmation";
import { readDraft, writeDraft, type Draft } from "./draft";
import { PaymentChoices, availableChannel } from "./PaymentChoices";

interface DocumentType {
  id: string;
  name: string;
  description: string | null;
  price: number;
}

export interface SavedEdit {
  requestId: string;
  revision: number;
  items: { documentTypeId: string; unitPrice: number }[];
}

interface NewRequestFormProps {
  studentId: string;
  documentTypes: DocumentType[];
  blockedDocumentTypeIds: string[];
  edit?: SavedEdit;
  onExitEdit?: (url: string) => void;
}

interface ReviewState {
  inactive: string[];
  overlap: string[];
  draft: Draft | null;
  reviewing: boolean;
  channel: Confirmation["channel"] | null;
  prices: Confirmation["prices"];
  busy: boolean;
  message: string;
  savedPath: string | null;
  checking: boolean;
  uncertain: boolean;
  retry: Confirmation | null;
}

function sameIds(a: string[], b: string[]) {
  return a.length === b.length && a.every((id) => b.includes(id));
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
  refresh: () => void = () => {},
  edit?: SavedEdit,
) {
  const isEdit = !!edit;
  const savedIds = edit ? edit.items.map((item) => item.documentTypeId) : [];
  const confirmedPrices: Confirmation["prices"] = edit
    ? Object.fromEntries(
        edit.items.map((item) => [item.documentTypeId, item.unitPrice]),
      )
    : {};
  // Unchanged sets keep confirmed prices; any changed set is priced from
  // the current catalog (empty map falls back to catalog in the UI).
  function editPrices(ids: string[]): Confirmation["prices"] {
    return isEdit && sameIds(ids, savedIds) ? confirmedPrices : {};
  }
  function savedPathForDetails() {
    return `/dashboard/requests/${edit?.requestId}?step=details`;
  }
  const initial: ReviewState = {
    inactive: [],
    overlap: [],
    draft: edit
      ? { documentIds: [...savedIds], submitToken: crypto.randomUUID() }
      : null,
    reviewing: false,
    channel: null,
    prices: edit ? { ...confirmedPrices } : {},
    busy: false,
    message: "",
    savedPath: null,
    checking: false,
    uncertain: false,
    retry: null,
  };
  let state = initial;
  let initialized = false;
  let detached = false;
  // Catalog contents last accounted for, and any newer contents seen while a
  // confirmation was unresolved. Reconciliation compares contents, not the
  // array identities server refreshes create.
  let knownAvailable: string[] | null = null;
  let deferredAvailable: string[] | null = null;
  const listeners = new Set<() => void>();
  function update(change: Partial<ReviewState>) {
    state = { ...state, ...change };
    listeners.forEach((notify) => notify());
  }
  function locked() {
    return state.busy || state.uncertain || !!state.savedPath;
  }
  function persist(draft: Draft | null) {
    // Saved edits live only in this store; never touch the draft slot.
    if (!isEdit) writeDraft(studentId, draft);
  }
  function current(draft: Draft) {
    // For edits the store itself is keyed by request/revision, so the
    // detached (unmounted/account-changed) check is the late-response guard.
    if (isEdit) return !detached;
    if (readDraft(studentId)?.submitToken === draft.submitToken) return true;
    update(initial);
    return false;
  }
  function recover(retry: Confirmation | null) {
    update({
      busy: false,
      checking: false,
      uncertain: true,
      retry,
      message: isEdit
        ? "Your changes may have been saved. Check this request before trying again."
        : "Your request may have been saved. Check Transactions before starting another request.",
    });
  }
  function openSaved(
    result: SavedDestination & { checkoutUrl?: string | null },
  ) {
    persist(null);
    const failed = result.nextStep === "payment" && result.checkoutUrl === null;
    const savedPath = `/dashboard/requests/${result.requestId}?step=${result.nextStep}${failed ? "&checkout=failed" : ""}`;
    update({ ...initial, savedPath });
    if (!detached) navigate(result.checkoutUrl ?? savedPath);
  }
  // Local eligibility reconciliation, separate from the one-time server
  // token lookup in restore. A genuine catalog change removes selections
  // that are no longer available, preserves the rest (and the submit token),
  // and sends the student back to selection/review so confirmation cannot
  // proceed unchanged. Unresolved confirmations stay untouched; the latest
  // catalog is deferred until editing unlocks.
  function reconcile(available: string[]) {
    if (knownAvailable !== null && sameIds(knownAvailable, available))
      return false;
    if (locked() || state.checking) {
      deferredAvailable = [...available];
      return false;
    }
    knownAvailable = [...available];
    deferredAvailable = null;
    const draft = state.draft;
    if (!draft) return false;
    const documentIds = draft.documentIds.filter((id) =>
      available.includes(id),
    );
    if (documentIds.length === draft.documentIds.length) return false;
    if (!current(draft)) return false;
    const remaining = documentIds.length ? { ...draft, documentIds } : null;
    persist(remaining);
    update({
      ...initial,
      draft: remaining,
      prices: editPrices(documentIds),
      inactive: state.inactive,
      overlap: state.overlap,
      message:
        "Some documents are unavailable or already requested. We removed them from your draft.",
    });
    return true;
  }
  function applyDeferred() {
    if (!deferredAvailable || locked() || state.checking) return false;
    const available = deferredAvailable;
    deferredAvailable = null;
    return reconcile(available);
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
    async restore(available: string[], reason: "mount" | "check" = "mount") {
      if (edit) {
        // Saved edits never look up their fresh token on mount and never
        // touch storage. Mount only reconciles locally against the catalog;
        // an explicit check after a lost response looks up with edit identity.
        if (reason === "mount") {
          if (initialized) {
            reconcile(available);
            return;
          }
          initialized = true;
          reconcile(available);
          return;
        }
        knownAvailable = [...available];
        if (state.busy || state.savedPath) return;
        const token = state.retry?.submitToken ?? state.draft?.submitToken;
        if (!token) return;
        update({ busy: true, checking: true });
        let saved;
        try {
          saved = await lookupConfirmation({
            expectedStudentId: studentId,
            submitToken: token,
            edit: { requestId: edit.requestId, revision: edit.revision },
          });
        } catch {
          if (state.draft && current(state.draft)) recover(state.retry);
          return;
        }
        if (detached) {
          initialized = false;
          update({ busy: false, checking: false });
          return;
        }
        const draftNow = state.draft;
        if (!draftNow || !current(draftNow)) return;
        if (saved) return openSaved(saved);
        const documentIds = draftNow.documentIds.filter((id) =>
          available.includes(id),
        );
        const remaining = documentIds.length
          ? { ...draftNow, documentIds }
          : null;
        update({
          ...initial,
          draft: remaining,
          prices: editPrices(documentIds),
          message:
            documentIds.length !== draftNow.documentIds.length
              ? "Some documents are unavailable or already requested. We removed them from your draft."
              : "",
        });
        return;
      }
      // This store belongs to one keyed form. Strict Mode may subscribe twice;
      // only an explicit status check should repeat the initial lookup. Later
      // mounts still reconcile genuine catalog changes locally.
      if (reason === "mount" && initialized) {
        reconcile(available);
        return;
      }
      initialized = true;
      knownAvailable = [...available];
      if (state.busy || state.savedPath) return;
      const stored = readDraft(studentId);
      if (!stored) return;
      update({ busy: true, checking: true });
      let saved;
      try {
        saved = await lookupConfirmation({
          expectedStudentId: studentId,
          submitToken: stored.submitToken,
        });
      } catch {
        if (current(stored)) recover(state.retry);
        return;
      }
      if (detached) {
        // A hidden route may reconnect this store later. Do not consume its
        // token while detached or leave the next mount stuck in "checking".
        initialized = false;
        update({ busy: false, checking: false });
        return;
      }
      if (!current(stored)) return;
      if (saved) return openSaved(saved);
      const documentIds = stored.documentIds.filter((id) =>
        available.includes(id),
      );
      if (documentIds.length === stored.documentIds.length) {
        update({ ...initial, draft: stored });
        return;
      }
      const draft = documentIds.length ? { ...stored, documentIds } : null;
      persist(draft);
      update({
        ...initial,
        draft,
        message:
          "Some documents are unavailable or already requested. We removed them from your draft.",
      });
    },
    reconcile,
    toggle(id: string) {
      applyDeferred();
      if (
        locked() ||
        state.reviewing ||
        state.inactive.includes(id) ||
        state.overlap.includes(id)
      )
        return;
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
      persist(draft);
      update({
        draft,
        message: "",
        ...(isEdit ? { prices: editPrices(documentIds) } : {}),
      });
    },
    discard() {
      if (locked()) return;
      deferredAvailable = null;
      if (edit) {
        // Discarding an edit changes nothing saved: clear only this store,
        // refresh the saved flow and return to it without confirming.
        update({ ...initial, draft: null, prices: {} });
        if (!detached) {
          refresh();
          navigate(savedPathForDetails());
        }
        return;
      }
      writeDraft(studentId, null);
      update(initial);
    },
    proceed() {
      // A deferred removal explains itself and keeps the student in
      // selection instead of silently entering review.
      if (applyDeferred()) return;
      if (state.draft && !locked()) update({ reviewing: true, message: "" });
    },
    edit() {
      if (!locked()) update({ reviewing: false, channel: null, message: "" });
    },
    choose(channel: Confirmation["channel"]) {
      applyDeferred();
      if (state.reviewing && !locked()) update({ channel });
    },
    async confirm(documents: DocumentType[]) {
      applyDeferred();
      const { draft, reviewing, channel, busy } = state;
      if (!draft || !reviewing || !channel || busy) return;
      let input = state.retry;
      if (!input) {
        if (state.uncertain) return;
        const selected = selectedDocuments(state, documents);
        const amount = selected.reduce((sum, doc) => sum + doc.price, 0);
        if (
          selected.length !== draft.documentIds.length ||
          !availableChannel(amount, channel)
        )
          return;
        input = {
          ...draft,
          expectedStudentId: studentId,
          channel,
          prices: Object.fromEntries(
            selected.map(({ id, price }) => [id, price]),
          ),
          ...(edit
            ? { edit: { requestId: edit.requestId, revision: edit.revision } }
            : {}),
        };
      }
      if (!current(draft)) return;
      update({ busy: true });
      let result;
      try {
        result = await confirmRequest(input);
      } catch {
        if (current(draft)) recover(input);
        return;
      }
      if (!current(draft)) return;
      if ("rejected" in result) {
        if (result.rejected === "documents") {
          const { inactive, overlap } = result;
          const documentIds = draft.documentIds.filter(
            (id) => !inactive.includes(id) && !overlap.includes(id),
          );
          const remaining = documentIds.length
            ? { ...draft, documentIds }
            : null;
          persist(remaining);
          const names = (ids: string[]) =>
            ids
              .map((id) => documents.find((doc) => doc.id === id)?.name ?? id)
              .join(", ");
          const message = [
            inactive.length &&
              `Removed unavailable documents: ${names(inactive)}.`,
            overlap.length &&
              `Removed documents already in an active request: ${names(overlap)}.`,
          ]
            .filter(Boolean)
            .join(" ");
          update({
            ...initial,
            draft: remaining,
            prices: editPrices(documentIds),
            message,
            inactive: [...state.inactive, ...inactive],
            overlap: [...state.overlap, ...overlap],
          });
          if (!detached) refresh();
        } else if (result.rejected === "channel") {
          update({
            busy: false,
            uncertain: false,
            retry: null,
            channel: null,
            message:
              "This payment method is unavailable for the total. Choose another method.",
          });
        } else {
          const message = {
            account:
              "Your account or profile changed. Check your account before continuing.",
            stale:
              "This request has changed. Open the saved request to review its status.",
            invalid:
              "This draft is invalid. Discard it and select your documents again.",
          }[result.rejected];
          if (edit && result.rejected === "stale") {
            // The saved request moved on: leave the edit, refresh it, and
            // show the saved flow instead of the stale local selection.
            // Exiting unmounts this form, so surface the notice by toast
            // rather than only in the (discarded) local message state.
            toast.warning(message);
            update({ ...initial, draft: null, prices: {}, message });
            if (!detached) {
              refresh();
              navigate(savedPathForDetails());
            }
            return;
          }
          update({ ...initial, draft, message });
          if (!detached) refresh();
        }
        return;
      }
      if ("review" in result) {
        update({
          busy: false,
          retry: null,
          uncertain: false,
          prices: result.review,
          channel: null,
          message:
            "Fees have changed. Review the new total and choose a payment method again.",
        });
        return;
      }
      openSaved(result);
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
      key={
        verified
          ? `${props.studentId}:${props.edit ? `${props.edit.requestId}:${props.edit.revision}` : ""}`
          : ""
      }
      {...props}
      verified={verified}
    />
  );
}

function StudentForm({
  studentId,
  documentTypes,
  blockedDocumentTypeIds,
  edit,
  onExitEdit,
  verified,
}: NewRequestFormProps & { verified: boolean }) {
  const router = useRouter();
  const heading = React.useRef<HTMLHeadingElement>(null);
  const notice = React.useRef<HTMLParagraphElement>(null);
  const [review] = React.useState(() =>
    createReview(
      studentId,
      (url) => {
        // Leaving edit mode (saved, discarded or stale) returns to the
        // saved request flow, which the parent renders again.
        if (edit) onExitEdit?.(url);
        if (url.startsWith("/")) router.replace(url);
        else window.location.replace(url);
      },
      () => router.refresh(),
      edit,
    ),
  );
  const state = React.useSyncExternalStore(
    review.subscribe,
    review.snapshot,
    review.snapshot,
  );
  const availableIds = () =>
    documentTypes
      .filter((doc) => !blockedDocumentTypeIds.includes(doc.id))
      .map((doc) => doc.id);
  // Server actions can return fresh arrays even when the catalog is unchanged.
  // The one-time token lookup runs on mount; later content changes to the
  // eligible IDs reconcile locally without repeating that lookup.
  const restoreOnMount = React.useEffectEvent(() =>
    review.restore(availableIds()),
  );
  React.useEffect(() => {
    if (verified) void restoreOnMount();
  }, [verified]);
  const availableKey = availableIds().join("\n");
  const reconcileCatalog = React.useEffectEvent(() =>
    review.reconcile(availableIds()),
  );
  React.useEffect(() => {
    if (verified) reconcileCatalog();
  }, [verified, availableKey]);

  const { reviewing, busy: isSubmitting, channel, message, savedPath } = state;
  // A failed status check returns to recovery with the same warning.
  const recoveryReady = state.uncertain && !isSubmitting;
  React.useEffect(() => {
    if (recoveryReady) heading.current?.focus();
    else if (message) notice.current?.focus();
  }, [recoveryReady, message]);
  const selectedIds = state.draft?.documentIds ?? [];
  const selectedDocs = selectedDocuments(state, documentTypes);
  const total = selectedDocs.reduce((sum, doc) => sum + doc.price, 0);
  if (state.checking) return <p role="status">Checking for a saved request…</p>;
  if (state.uncertain)
    return (
      <Card className="student-request @container/request mx-auto max-w-2xl wrap-anywhere">
        <CardHeader>
          <CardTitle as="h1" ref={heading} tabIndex={-1}>
            Check your request
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p role="alert">{message}</p>
          {state.retry && (
            <p className="text-sm text-muted-foreground">
              Retrying uses the same documents and payment method. It won’t
              create a second request.
            </p>
          )}
          <div
            className="flex flex-wrap gap-3 @max-[34rem]/request:flex-col
              *:h-auto! *:max-w-full *:py-2 *:text-center *:whitespace-normal"
          >
            <Button asChild variant="outline">
              {edit ? (
                <Link href={`/dashboard/requests/${edit.requestId}`}>
                  Open saved request
                </Link>
              ) : (
                <Link href="/dashboard/transactions">View Transactions</Link>
              )}
            </Button>
            <Button
              variant="outline"
              disabled={isSubmitting}
              onClick={() => review.restore(availableIds(), "check")}
            >
              Check status
            </Button>
            {state.retry && (
              <Button
                disabled={isSubmitting}
                onClick={() => review.confirm(documentTypes)}
              >
                {isSubmitting ? "Retrying…" : "Retry confirmation"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  if (savedPath)
    return (
      <Card className="mx-auto max-w-2xl">
        <CardContent className="py-10 text-center sm:py-8">
          <div
            role="status"
            className="mx-auto flex size-11 items-center justify-center rounded-full bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]"
          >
            <CheckCircle2 aria-hidden className="size-5" />
            <span className="sr-only">Your request was saved.</span>
          </div>
          <h1 className="mt-4 text-base font-semibold">Your request was saved.</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            You can reopen it and continue when you’re ready.
          </p>
          <Button asChild className="mt-5 w-full min-h-11 sm:w-auto sm:min-h-9">
            <Link href={savedPath}>Open saved request</Link>
          </Button>
        </CardContent>
      </Card>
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
            {message && (
              <p role="alert" ref={notice} tabIndex={-1}>
                {message}
              </p>
            )}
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
    <div className="student-request @container/request mx-auto max-w-3xl space-y-6 wrap-anywhere">
      <div>
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-2xl font-bold tracking-tight sm:text-3xl"
        >
          {reviewing
            ? edit
              ? "Review revised documents"
              : "Review and pay"
            : edit
              ? "Edit documents"
              : "Request documents"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {reviewing
            ? "Check your documents and fees before confirming."
            : edit
              ? "Update your saved documents. Nothing changes until you confirm."
              : "Select one or more documents to request from the registrar."}
        </p>
      </div>

      {!edit && (
        <div className="@container/flow">
          <FlowStepIndicator
            currentStep={reviewing ? "payment" : "details"}
            completed={{
              details: reviewing,
              payment: false,
              appointment: false,
            }}
            disabled={["details", "payment", "appointment"]}
            onSelect={() => undefined}
          />
        </div>
      )}

      <div className="space-y-5">
        <p className="sr-only" role="status" aria-live="polite">
          {isSubmitting
            ? "Submitting your request."
            : selectedDocs.length === 0
              ? "No documents selected."
              : `${selectedDocs.length} ${selectedDocs.length === 1 ? "document" : "documents"} selected. Total due ₱${total.toLocaleString()}.`}
        </p>
        {message && (
          <p
            ref={notice}
            tabIndex={-1}
            role="alert"
            className="rounded-lg border border-destructive/30 px-3 py-2 text-sm text-destructive-text"
          >
            {message}
          </p>
        )}
        {!reviewing && (
          <Card className="@container">
            <CardHeader className="border-b border-border/70 pb-4">
              <CardTitle as="h2" id="document-selection-heading">
                Select Documents
              </CardTitle>
            </CardHeader>
            <CardContent>
              <fieldset className="min-w-0" aria-labelledby="document-selection-heading">
                <legend className="sr-only">
                  Documents to include in this request
                </legend>
                <div className="grid grid-cols-1 gap-3 @min-[32rem]:grid-cols-2">
                  {documentTypes.map((doc) => {
                    const isSelected = selectedIds.includes(doc.id);
                    const inactive = state.inactive.includes(doc.id);
                    const isBlocked =
                      inactive ||
                      state.overlap.includes(doc.id) ||
                      blockedDocumentTypeIds.includes(doc.id);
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
                        className={`group flex min-w-0 flex-col justify-between rounded-lg border p-4 @max-[16rem]/request:p-2 text-left wrap-anywhere transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                          isBlocked
                            ? "cursor-not-allowed border-dashed border-border bg-secondary text-muted-foreground"
                            : isSelected
                              ? "border-sidebar-primary bg-sidebar-primary/5 ring-1 ring-sidebar-primary"
                              : "border-border bg-card hover:border-input hover:bg-secondary"
                        }`}
                      >
                        <div className="w-full">
                          <div className="flex items-start justify-between gap-2.5 @max-[14rem]/request:flex-col-reverse">
                            <span className="text-base font-semibold leading-5">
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
                              {inactive
                                ? "No longer available"
                                : "Already active in another request"}
                            </p>
                          )}
                          {doc.description && (
                            <p className="mt-1.5 text-sm leading-5 text-muted-foreground">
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
              <div className="flex flex-wrap items-center justify-between gap-2">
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
                  className="flex items-baseline justify-between gap-4 text-sm @max-[16rem]/request:flex-col @max-[16rem]/request:gap-1"
                >
                  <span className="wrap-anywhere text-muted-foreground">
                    {doc.name}
                  </span>
                  <span className="max-w-full shrink-0 tabular-nums text-foreground">
                    ₱{doc.price.toLocaleString()}
                  </span>
                </div>
              ))}
              <Separator />
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 border-t pt-3">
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
              <fieldset className="min-w-0" disabled={isSubmitting}>
                <PaymentChoices
                  amount={total}
                  value={channel}
                  onChange={review.choose}
                />
              </fieldset>
            </CardContent>
          </Card>
        )}
        {reviewing && (
          <p className="text-sm text-muted-foreground">
            {edit
              ? "Confirming updates your saved request under the same reference. "
              : "Confirming creates an official request. "}{" "}
            {channel === "CASH"
              ? "You won’t be able to change these documents. Pay at the cashier when you collect them."
              : "Online payments are processed by Xendit."}
          </p>
        )}
        <div className="flex flex-col-reverse gap-3 *:h-auto! *:min-h-11 *:py-2 *:whitespace-normal *:wrap-anywhere @min-[34rem]/request:flex-row @min-[34rem]/request:items-center">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() => {
              review.discard();
              // Edit discard stays on the saved flow (the store navigates
              // there and exits edit mode); only a new draft leaves.
              if (!edit) router.push("/dashboard/transactions");
            }}
          >
            {edit
              ? "Discard changes"
              : selectedIds.length
                ? "Discard draft"
                : "Cancel"}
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
            className="@min-[34rem]/request:flex-1"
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
