# Draft-first student requests implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let students review documents freely, commit once at payment confirmation, and safely recover an unsuccessful checkout.

**Architecture:** Keep draft selections in the browser. One server transaction confirms a new or revised request and reserves any online attempt. Run provider calls outside transactions and reconcile by attempt identity, including on the return page.

**Tech Stack:** Next.js 16 App Router, TypeScript, Prisma 7, PostgreSQL, Xendit, Vitest.

**Spec:** [Approved design](../specs/2026-12-22-draft-first-requests-design.md)

## Global Constraints

- No request, payment, reservation, reference or notice before explicit confirmation.
- Recheck student, owner, state, document eligibility, fees and channel limits server-side.
- Retain reference, attribution, history and confirmed prices for unchanged sets.
- Explicit cash confirmation permanently locks document edits, even after switching.
- Unknown checkout state blocks replacement, edits and cancellation. Never hold locks across HTTP.
- Keep booking, refunds and existing cancellation eligibility. Use sandbox payments only.
- Read installed Next.js `app/getting-started/{mutating-data,route-handlers,server-and-client-components}.md` before coding. Use a feature branch. Run lint before commits; stage only task files.

## Review Focus

1. Legacy default Cash without CASH confirmation must remain editable when eligible.
2. Provider timeout after session creation must never start a second payable session.
3. A late success with the same amount as revised documents must go to staff review.
4. Reordered documents and a fee increase must preserve the confirmed price on retry.
5. A shared browser or disabled storage must never expose another student's draft.

---

## File map and conventions

Paths below use `D = src/app/(student)/dashboard`, `R = D/requests`,
`F = R/[id]`, `L = src/lib`, `A = src/app/(admin)/admin`. Expand aliases and
quote shell paths. `R` owns confirmation and UI, `L` owns shared policy and
payment transitions, API routes authenticate and delegate. Each task lists
its files. Tests below name expected assertions; use existing Vitest mock
fixtures and local test helpers. Run `npm test -- <filter>` with the specified
filename fragment before implementation (expect missing behavior), then again
afterward (all green). Commit steps use `git commit -m` after staging listed files.

### Task 1: Persist attempt identity and define the edit policy

**Files:** Modify `prisma/schema.prisma`, `L/request-rules.ts`, `L/request-rules.test.ts`.
Create `prisma/migrations/20261222000100_checkout_attempts/migration.sql`.

**Interfaces:** Export `CheckoutState = 'NONE' | 'STARTING' | 'ACTIVE' | 'UNKNOWN' | 'INACTIVE' | 'COMPLETED'`
and `canEditDocuments(input: CancelRequestInput & { cashConfirmed: boolean; checkout: CheckoutState }): boolean`.

- [ ] Add `legacy cash default, switched cash and checkout eligibility` assertions:
  `expect(canEditDocuments(legacyPending)).toBe(true)`;
  `expect(canEditDocuments(afterCashSwitch)).toBe(false)`. Table-test all checkout states,
  processing, terminal, paid/refunded and scheduled pickup; allow only Pending with
  Pending/Failed payment, absent/cancelled pickup, no cash history and NONE/INACTIVE.
- [ ] Run `npm test -- request-rules` and confirm failure.
- [ ] Add `DocumentRequest.revision Int @default(0)`, `Payment.cashConfirmed Boolean @default(false)`,
  `Payment.currentAttemptId String?` and `CheckoutAttempt` with unique ID, payment FK,
  revision, channel, amount, state, unique nullable provider session ID and timestamps.
  Backfill cash from CASH channel or recorded cash selection, never method alone.
  Import existing session IDs as current attempts (unknown until verified), preserve
  prior session identities available in history. Keep payment fields for compatibility.
- [ ] Implement policy in `L/request-rules.ts`; keep cancellation policy distinct.
- [ ] Run `npx prisma validate`, `npx prisma generate`, then `npm test -- request-rules`.
  Apply migration on a disposable database with legacy fixtures; verify counts, cash
  flags and unique session mapping before release.
- [ ] Commit `feat: track checkout attempts and document edit eligibility`.

### Task 2: Make online checkout and callbacks safe to retry

**Files:** Create `L/checkout-attempts.ts`, `L/checkout-attempts.test.ts`,
`src/app/api/xendit/webhook/route.test.ts`. Modify `L/xendit.ts`, `L/payments.ts`,
`L/payments.test.ts`, `L/payment-events.ts`, `D/payments/actions.ts`,
`D/payments/success/page.tsx`, `src/app/api/xendit/webhook/route.ts`,
`src/app/api/payments/checkout/route.ts`, `A/payments/{actions.ts,PaymentDetails.tsx}`.

**Interfaces:** Use Task 1 states. Export `reserveAttempt(tx: Prisma.TransactionClient, paymentId: string, channel: XenditChannel, revision: number): Promise<string>`,
`launchAttempt(id: string): Promise<string | null>` (URL or recovery),
`checkCheckout(paymentId: string, endActive: boolean): Promise<CheckoutState>`,
`reconcileSession(session: XenditSession): Promise<'paid' | 'inactive' | 'review' | 'pending'>`.

- [ ] Add `timeout blocks retry` (`expect(createSession).toHaveBeenCalledTimes(1)`),
  `active same channel resumes`, `cancel error requires recheck`, `completed wins over cancel`,
  `definite rejection unlocks`, `old equal-price success` (`expect(result).toBe('review')`;
  `expect(markPaid).not.toHaveBeenCalled()`), duplicate callback, invalid token,
  currency mismatch, early callback before session binding and stale return-page tests.
- [ ] Run `npm test -- checkout-attempts payments.test xendit/webhook` and confirm failures.
- [ ] Reserve STARTING once under a payment row lock. Claim launch once by conditional
  transition to UNKNOWN before HTTP. Send attempt ID as Xendit reference and keep payment
  ID in metadata. Bind session by attempt ID with compare-and-set. Persist definitive
  rejection as INACTIVE; ambiguous failures stay UNKNOWN. Never infer expiry locally.
- [ ] Reuse matching ACTIVE links. Require explicit cancellation then provider verification
  of CANCELED/EXPIRED before replacement. Reconcile COMPLETED first. For lost responses
  use verified provider session reference to bind callbacks; unresolved attempts stay
  locked with a staff-visible event. Retain legacy payment-ID reference matching by session.
- [ ] Route authenticated callbacks and verified return-page reads through one transaction
  checking session, current attempt, revision, PHP amount and payable state. Deduplicate
  events. Flag conflicting success in payment history for staff review. Guard manual
  payment against a concurrent active checkout or changed amount. Preserve existing
  refund behavior and student ownership checks on checkout routes.
- [ ] Rerun Task 2 filters; expect PASS including existing payment tests.
- [ ] Commit `fix: serialize checkout attempts and reconcile late payments`.

### Task 3: Confirm new requests and edits atomically

**Files:** Create `L/request-confirmation.ts`, `R/confirmation.test.ts`. Modify
`R/{actions.ts,actions.test.ts,flow-actions.ts,flow-actions.test.ts,cancel.test.ts}`,
`D/appointments/actions.ts`, `A/requests/actions.ts`, `L/payment-events.ts`.

**Interfaces:** Consume Tasks 1–2. Define `Confirmation` with `documentIds: string[]`,
`prices: Record<string, number>`, `channel: 'CASH' | XenditChannel`, `submitToken: string`,
optional `edit: {requestId: string; revision: number}`. Export server action
`confirmRequest(input: Confirmation): Promise<{requestId: string; checkoutUrl: string | null} | {review: Record<string, number>}>`
and `endCheckout(requestId: string): Promise<CheckoutState>`.

- [ ] Add `replayed confirmation` (`expect(sendStudentNotificationEmail).toHaveBeenCalledTimes(1)`),
  `reordered retry after fee increase` (`expect(payment.amount).toBe(originalTotal)`),
  `changed set reprices every item`, `stale quote writes nothing`, `own items excluded`,
  `same token different owner denied`, `two tabs overlapping`, `stale revision rejected`,
  `checkout blocks tracker cancellation`, `booking or processing wins before edit`,
  and `cash remains locked after switch`. Cover all four channels and over-limit totals.
- [ ] Run `npm test -- confirmation requests/actions flow-actions cancel.test` and confirm failures.
- [ ] Share one transaction for submission and edits. Lock student then request then payment;
  re-read state after locks, check token replay before overlap, validate nonempty distinct
  active IDs, exclude only the owned edit target. Compare sets independent of order.
  For changed/new sets return current unit prices for re-review on mismatch. Apply
  existing ₱100,000 GCASH/PAYMAYA and ₱50,000 QRPH limits to authoritative totals.
- [ ] Reuse reference allocation, staff snapshot and token uniqueness. Write items, totals,
  events, pending payment and CASH flag or reserved attempt atomically. On edits retain
  reference and payment ID, increment revision, detach inactive session pointers,
  preserve audit history and record old/new items. Only the winning creation sends
  notices. Launch after commit; return saved ID even on launch failure.
- [ ] Require ownership and verified inactivity on method replacement and cancellation
  from every route. Serialize booking and staff transitions against the same request
  lock. Reject stale mutations. Retire the old submission action with its UI caller
  in Task 4; keep this branch undeployed until then.
- [ ] Rerun Task 3 filters; verify concurrent overlap and checkout-versus-edit using
  two independent connections on the disposable database (only one mutation wins).
- [ ] Commit `feat: confirm document selections with the payment method`.

### Task 4: Move student review before persistence

**Files:** Create `R/new/{draft.ts,draft.test.ts,PaymentChoices.tsx}`. Modify
`R/new/{page.tsx,NewRequestForm.tsx,new-request-form.test.tsx}`, `src/app/providers.tsx`,
`F/PaymentStep.tsx`, `R/{actions.ts,actions.test.ts}`.

**Interfaces:** Consume Task 3. Export `Draft = {documentIds: string[]; submitToken: string}`,
`readDraft(studentId: string): Draft | null`, `writeDraft(studentId: string, draft: Draft | null): void`,
`clearDrafts(): void`. Share `PaymentChoices({amount, value, onChange}: {amount: number; value: Confirmation['channel'] | null; onChange: (channel: Confirmation['channel']) => void})`.

- [ ] Add `review, edit and selection` (`expect(confirmRequest).not.toHaveBeenCalled()`),
  `same-tab refresh keeps token`, `sign-out clears drafts`, `blocked storage uses memory`,
  `other student sees nothing` (`expect(readDraft('other')).toBeNull()`), corrupt data,
  discarded selection, double click, changed quote and failed handoff tests.
- [ ] Run `npm test -- draft.test new-request-form` and confirm failures.
- [ ] Hydrate validated IDs after mount; scope session storage by student and clear the
  draft namespace on confirmed sign-out/account change. Filter newly unavailable IDs
  with an explanation. Keep edits to official records in component state only.
- [ ] Replace initial submission with “Continue to payment”. Show items, fees, total,
  “Edit documents”, discard and channel choices. Explain that confirming creates a request.
  Require a deliberate final click; reuse token on uncertain responses. Clear draft
  once the saved ID is known. Route to checkout URL, saved payment recovery or cash booking.
- [ ] Remove the direct creation export and port its remaining tests to the confirmed path.
- [ ] Rerun Task 4 filters and `npm test -- requests/actions`; expect PASS.
- [ ] Commit `feat: review student requests in a browser draft`.

### Task 5: Recover existing requests and verify the whole journey

**Files:** Modify `F/{flow-data.ts,flow-types.ts,RequestFlow.tsx,DetailsStep.tsx,PaymentStep.tsx,flow-data.test.ts,request-flow.test.tsx}`,
`R/new/NewRequestForm.tsx`, `D/transactions/{page.tsx,TrackerActions.tsx}`,
`docs/diagrams/{student-journey.md,payment-flow.md,request-lifecycle.md}`.

**Interfaces:** Add `revision: number`, `canEdit: boolean`, `canCancel: boolean`,
`checkout: CheckoutState` to `RequestFlowData`. Reuse Task 4 form with optional
`edit: {requestId: string; revision: number; items: {documentTypeId: string; unitPrice: number}[]}`.

- [ ] Add `active checkout offers resume or end`, `unknown shows refresh only`,
  `expired checkout unlocks edits`, `discard leaves saved items intact`
  (`expect(confirmRequest).not.toHaveBeenCalled()`), `cash switch retains lock`,
  `reconfirm retains reference`, `paid proceeds to booking`, and `legacy cancellation` tests.
- [ ] Run `npm test -- request-flow flow-data` and confirm failures.
- [ ] Derive capabilities server-side. Link tracker to recovery. Use explicit end-session
  confirmation and refresh after reconciliation. Reuse cancellation dialog and show
  the existing appointment restriction. Prefill eligible edits, show the full revised
  quote, reconfirm using Task 3, and refresh saved data on stale state or discard.
- [ ] Update the three diagrams to distinguish draft, confirmed request and verified payment.
- [ ] Run `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build` and
  `graphify update .`. Expect green checks with no new lint warnings; record blockers.
- [ ] On a disposable database and sandbox, check mobile and desktop: abandon before
  confirmation (zero rows), confirm cash (one request), switch to online and fail
  (locked), abandon online then end and edit (same reference), pay and book, cancel
  eligible unpaid request. Confirm tracker, staff totals, history and notice counts.
- [ ] Commit `feat: recover unpaid requests from the student flow`.
