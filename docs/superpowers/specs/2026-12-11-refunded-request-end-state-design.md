# Refunded Request End State — Design

Date: 2026-12-11 · Status: approved · Size: small change

## Intent

When an admin records a refund, the student’s Transactions card stays stuck
at “Submitted” (step 1 of the progress strip) with only a small
`₱X · Refunded` line in the payment box — a dead end implying the request is
still waiting. The admin record is stuck too: it still offers “Process
request”, but can neither Complete (requires `Paid`) nor Reject (blocked for
`Refunded` payments).

## Decision (made by user: agent decides the how)

Refunds stay a manual, admin-only process. No student self-service refund and
no money movement in-app: staff still refund in the Xendit dashboard / bank
transfer first, then record it (the existing dialog already says recording
“does not move money by itself”). The fix is only the request’s end state.

## Approaches considered

- **A. Auto-cancel on refund (picked).** Inside the existing refund
  transaction, move the request to `Cancelled` unless it is already terminal.
  Reuses the existing terminal vocabulary everywhere (badges, filters, admin
  next-actions, detail-page banner) with no schema change — `status` is a
  plain `String` in `prisma/schema.prisma`, and `Cancelled` already exists in
  every list. Tradeoff: the badge says “Cancelled”, not *why*; the why stays
  visible via the `Refunded` payment line, the payment event log, and the
  appointment notes (“Cancelled: payment refunded”).
- **B. New `Refunded` request status (rejected).** Clearest label, but it
  must be added to every terminal/blocking list, filter, badge, and email
  template (`request-rules.ts`, `appointment-rules.ts`, `payment-rules.ts`,
  admin managers, email templates), and duplicates state the payment row
  already carries.
- **C. Display-only patch (rejected).** Special-casing the student card
  leaves the database and admin queue saying `Pending`; admin could still
  “process” a refunded request. Fixes the symptom, not the state.

`Completed` was ruled out for the end state: in this codebase Completed means
fulfilled *and* money kept (`canCompleteRequest` requires `Paid`). A refund
means the order was unwound, so `Cancelled` is the honest terminal state.
`Rejected` was ruled out: rejection is blocked precisely for `Paid`/`Refunded`
payments and implies a refusal, not a money-back outcome.

## Behavior

1. **Refund transition** — in `adminMarkPaymentRefunded`
   (`src/app/(admin)/admin/payments/actions.ts`), within the same
   `$transaction` and only after the `Paid → Refunded` guarded update
   succeeds: set `DocumentRequest.status = "Cancelled"` where the current
   status is not `Completed`, `Rejected`, or `Cancelled`. Existing behavior
   is otherwise unchanged: payment event, `PAYMENT_REFUNDED` notification and
   email, and cancelling a `Scheduled` appointment (including clearing
   `appointmentId`) stay as they are. No separate “Request Cancelled”
   notification/email — the refund ones already tell the student, avoiding a
   double-notify.
2. **Edge case** — refund recorded after pickup (`Completed`) leaves the
   request `Completed`; only the payment shows `Refunded`. History is not
   rewritten. This is the sole refund entry point (there is no webhook refund
   path), so no other caller needs the same guard.
3. **Backfill** — a one-off script (following the `scripts/` pattern, e.g.
   `scripts/preview-emails.ts`) sets `Cancelled` on existing non-terminal
   requests whose payment is `Refunded`, logging the count. Idempotent; run
   once per environment. No Prisma migration — no schema change.
4. **UI** — no new components. Student card: progress strip is hidden
   (existing `Cancelled` rendering), card sorts with finished requests,
   payment line reads `₱X · Refunded`, no action footer. Admin record:
   `Cancelled` has no next action, so the stuck Process/Reject cycle
   disappears; the existing status filter already includes `Cancelled`.
   - *Amendment (2026-12-11):* student-facing surfaces label a
     refund-caused cancellation “Refunded” for clarity, display-only. When
     `status === "Cancelled"` and the payment is `Refunded`, the card badge
     reads “Refunded” and the detail banner reads “This request was
     refunded — no further steps are available.” The guard is scoped to
     `Cancelled`+`Refunded`, so a `Completed` request refunded after pickup
     keeps its “Completed” badge. Internal/admin status remains `Cancelled`;
     no new request status.
   - *Amendment (2026-12-11, color coding):* student badge hues are one per
     outcome family — Pending amber, Processing sky, Ready emerald,
     Completed emerald (explicit, previously the muted fallback), Refunded
     violet (distinct from Completed and from destructive
     Cancelled/Rejected), with the card’s payment-line “Refunded” text violet
     to match. Muted remains only the unknown-status fallback. Admin’s
     separate badge variants are unchanged.

## Non-goals

- No student-facing refund request flow; no Xendit refund API integration.
- No new request status; no `declineReason` reuse for refunds.
- No notification/email copy changes.

## Verification

- New unit tests for the refund action (none exist today for
  `admin/payments/actions.ts`): `Pending`/`Processing`/`Ready` → `Cancelled`
  on refund; `Completed` unchanged; refund on a non-`Paid` payment throws and
  changes nothing. Follow the mocking pattern in
  `src/app/(admin)/admin/requests/actions.test.ts`.
- `npm test` and `npm run lint` pass; backfill script reports the expected
  count against a database containing a stuck refunded row.

## Left to the builder

- Exact query shape for the guarded status update (e.g. `updateMany` with
  `status: { notIn: [...] }`, matching the student-cancel pattern).
- Backfill script invocation/logging style, consistent with `scripts/`.
