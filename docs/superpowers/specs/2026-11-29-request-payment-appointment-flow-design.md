# Request → Payment → Appointment Flow

> **Amended 2026-12-05:** the 7-day lead time was removed. Students can book a
> pickup for today; the bookable window is now today through 90 days out, and
> admins may open same-day dates.

## Overview

Today the three student steps — requesting a document, paying for it, and
booking a pickup appointment — are independent screens with no enforced order.
Appointment booking is gated on the request being `Ready`, a status an admin
sets manually, and it ignores payment entirely. Students can therefore book a
pickup for a document they have not paid for, and they must wait for an admin
before they can pick a date at all.

This spec turns the three steps into one guided, resumable journey modelled on
the NBI online appointment flow:

1. Request a document.
2. Pick a payment channel — GCash, Maya, QR Ph, or cash at pickup.
3. Book a pickup appointment on a date the admin has opened.

**Goal:** a student submits a request, lands on a per-request stepper page, pays
(or chooses cash), and books an appointment — without waiting for an admin
`Ready` transition, and with progress emails keeping them informed.

## Current state

- `createDocumentRequest` creates a `Pending` request and a `Pending` `Cash`
  payment in one transaction.
- Online payment can be started from `/dashboard/payments` at any time while the
  payment is payable (`src/lib/payment-rules.ts`).
- `getEligibleRequests` returns requests with `status = "Ready"` and no
  appointment. `createAppointment` re-checks `status = "Ready"`.
- `createAppointment` creates an `Appointment` with `documentRequestId` but
  never sets `DocumentRequest.appointmentId`, so `request.appointment` is null
  even after booking. The requests list reads that relation; the dashboard
  queries `prisma.appointment.findFirst` directly.
- There is no notion of bookable dates; any date within 30 days is accepted.
- Email exists only for authentication flows (`Resend` in `src/lib/auth.ts`).
  In-app notifications already cover payment and appointment events.

## Locked decisions

| Decision | Choice |
|---|---|
| Flow shape | One per-request stepper page: `/dashboard/requests/[id]` |
| Appointment gate | `payment.status = "Paid"` **or** `payment.channel = "CASH"` |
| Admin `Ready` | No longer gates booking; remains an admin fulfilment status |
| Bookable dates | Admin explicitly opens dates; no per-slot capacity |
| Earliest date | 7 days from today, enforced on both admin and student sides |
| Latest date | 90 days from today |
| Time slots | Existing `AM` / `PM` |
| Cash | Student selects the cash card in step 2 (`channel = "CASH"`); payment stays `Pending` until an admin marks it `Paid` |
| Existing pages | Kept; roles adjusted so actions happen in one place |
| Admin scope | Minimal: date open/close + existing queue actions; auto-cancel on reject/refund |
| Request fields | Unchanged: document type, quantity, notes |

## Non-goals

- Per-date or per-slot capacity limits.
- Per-date notes, bulk availability tools, or recurring weekly templates.
- Removing the admin `Ready` / `Processing` / `Completed` workflow.
- Automated refunds, partial payments, or multiple payments per request.
- SMS notifications.
- Redesigning the document request form or the NBI-style field set.
- Calendar sync (ICS) or email attachments.

## Journey and gates

```
/dashboard/requests/new
        │  submit (type, quantity, notes)
        ▼
/dashboard/requests/[id]  ── stepper
   Step 1  Details      always complete
   Step 2  Payment      GCash / Maya / QR Ph ──► Xendit ──► success page
                        Cash ──► channel = CASH, step done
   Step 3  Appointment  enabled dates ≥ today + 7, AM/PM
        │
        ▼
   Appointment created; request stays Pending for admin fulfilment
```

### Step rules

| Step | Complete when |
|---|---|
| 1. Details | The request exists |
| 2. Payment | `payment.status = "Paid"`, or `payment.status = "Pending"` with `channel = "CASH"` |
| 3. Appointment | A `Scheduled` appointment exists |

There are **three predicates**, and every surface composes them the same way:

- **`isTerminalRequest`** — the request is `Rejected`, `Cancelled`, or
  `Completed`, or the payment is `Refunded` or `Cancelled`.
- **`isPaymentStepComplete`** — the payment is `Paid`, **or** it is `Pending`
  with `channel = "CASH"`. A `Failed` payment is never "complete". If a student
  chooses cash and later starts an online payment, `channel` changes to the
  online channel and step 3 locks again.
- **`canBookAppointment`** — `!isTerminalRequest` **and** the payment is
  `Pending` or `Paid` **and** (`Paid` or `channel = "CASH"`) **and** the
  existing appointment is `null` or `Cancelled`.

`Payment.channel` is the single source of truth for the student's choice. It is
`null` on a brand-new payment, `CASH` after the cash card, and one of `GCASH`,
`PAYMAYA`, or `QRPH` after an online choice. The `METHOD_SELECTED` event is
still written for the audit trail, but no gate reads it.

**Step 3 unlocks only when `isPaymentStepComplete && !isTerminalRequest`.**
Steps 2–3 are disabled whenever `isTerminalRequest` is true. The requests-list
CTA, the fallback chooser, and deep-link clamping all use the same expressions,
so a request cannot look bookable in one place and be rejected in another.

Because `channel` starts `null`, a brand-new request satisfies neither half of
`canBookAppointment`. The old `method` default of `Cash` made every new payment
technically bookable; that loophole is gone, and the student must pick a channel
before step 3 opens on either the client or the server.

Deep links: `?step=` may select any step at or below the first incomplete step.
A request for `step=appointment` is clamped to step 2 unless
`isPaymentStepComplete && !isTerminalRequest` is true. The Xendit migration
backfills `channel = "CASH"` for pre-existing cash payments, so those students
are not asked to choose again.

Default step: the first incomplete step. When all three are complete, the page
opens step 3 in its read-only booked state. When `isTerminalRequest` is true,
the page opens step 1 with a status banner and steps 2–3 disabled.

### Appointment eligibility

`canBookAppointment` takes the **existing appointment status**, not a boolean,
so it can distinguish never-booked from cancelled and from terminal:

```ts
canBookAppointment({
  requestStatus,
  paymentStatus,
  paymentChannel, // null | "CASH" | "GCASH" | "PAYMAYA" | "QRPH"
  existingAppointmentStatus, // null | "Scheduled" | "Cancelled" | "Completed" | "No-show"
})
```

It returns true only when **all** hold:

- `isTerminalRequest` is false.
- `existingAppointmentStatus` is `null` or `"Cancelled"`.
- `payment.status` is `Pending` or `Paid`.
- `payment.status = "Paid"` **or** `payment.channel = "CASH"`.

A `Paid` online payment unlocks booking immediately. A cash request unlocks
booking once `channel` is `CASH` and the payment is not terminal.

`createAppointment` looks up the existing appointment **before** calling
`canBookAppointment`, so it can return the specific messages: "already has an
appointment" for `Scheduled`, "can no longer be rebooked" for
`Completed`/`No-show`. `canBookAppointment` itself only answers "may this
request book a new or replacement date?".

`selectCashPayment` accepts a `Failed` payment and resets it to `Pending`
(recording the `Failed → Pending` change on the event), so a student can recover
from a failed checkout by switching to cash. `Refunded` and `Cancelled` payments
are never bookable.

Because a stale online checkout can fail *after* the student switched to cash,
`confirmPaymentFailed` must no-op when `payment.channel === "CASH"` — return
`false` without changing status or creating a notification. This closes the
Cash + `Failed` gap at its source, in addition to `isPaymentStepComplete`
requiring `Pending`. The Xendit action also cancels the abandoned session when
cash is selected, so this guard is a backstop rather than the main defence.

### Re-booking after cancellation

`Appointment.documentRequestId` is `@unique`, so a second row cannot be created
for the same request. `createAppointment` therefore looks up the existing
appointment first:

| Existing status | Behaviour |
|---|---|
| none | Create a new appointment |
| `Cancelled` | Update the same row to `Scheduled` with the new date/slot, clear `notes`, and set `DocumentRequest.appointmentId` again |
| `Scheduled` | Reject: "This request already has an appointment" |
| `Completed` / `No-show` | Reject: "This request can no longer be rebooked" |

Both student `cancelAppointment` and admin `updateAppointmentStatus` must clear
`DocumentRequest.appointmentId` when an appointment becomes `Cancelled`, so the
stepper and requests list agree with the appointment row.

**Auto-cancel rule:** when a request is rejected (`rejectRequest`) or a payment
becomes `Refunded` (`adminMarkPaymentRefunded`), a `Scheduled` appointment is
set to `Cancelled` in the same transaction, `DocumentRequest.appointmentId` is
cleared, and the student receives the existing cancellation notification. A
request becoming `Completed` does **not** auto-cancel — the pickup may already
have happened — so admins close those from the appointments queue.

### Date rules

- A date is bookable when it is between `today + 7` and `today + 90`
  (inclusive) **and** an `AppointmentDate` row exists with `isOpen = true`.
- **Rescheduling uses the identical rules.** `rescheduleAppointment` and the
  `RescheduleDialog` calendar in `AppointmentsList.tsx` move from the old
  30-day window to the same 7–90 day window and the same open-date check.
  A student may not move an appointment to a closed date.
- Admin may close any date, including dates inside the lead window.
- Admin may not open a date earlier than `today + 7`.
- Closing a date never changes existing appointments.
- Dates are stored at local midnight, matching the existing
  `Appointment.date` convention (`new Date("YYYY-MM-DD" + "T00:00:00")`).

## Data model

### New model

```prisma
model AppointmentDate {
  id        String   @id @default(cuid())
  date      DateTime @unique          // local midnight
  isOpen    Boolean  @default(true)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@map("appointmentDate")
}
```

Deliberately **no** relation to `Appointment` and **no** capacity column:
availability is a simple on/off calendar. Existing appointments are unaffected
when a date is closed.

### Other schema changes

- `Appointment` keeps `date`, `timeSlot`, `status`.
- `Payment` keeps `method` and `status`, and gains `channel`
  (`CASH` | `GCASH` | `PAYMAYA` | `QRPH` | `null`) plus the provider renames
  described in `2026-11-30-xendit-payments-design.md`. `channel` is the source
  of truth for the student's choice; `METHOD_SELECTED` is written for audit
  only.
- `DocumentRequest` is unchanged.

### Bug fix: appointment link

When an appointment is created, `createAppointment` must set **both** sides in
one transaction:

```ts
const appointment = await tx.appointment.create({ data: { documentRequestId, ... } });
await tx.documentRequest.update({
  where: { id: documentRequestId },
  data: { appointmentId: appointment.id },
});
```

Without this, `request.appointment` stays null and the stepper, requests list,
and dashboard never show the booking. `cancelAppointment` already clears
`appointmentId`; it stays as is.

### Migration

- Add `AppointmentDate` and run `npx prisma db push` (or a migration).
- **Backfill the appointment link**, because existing appointments never set
  `DocumentRequest.appointmentId`:

  ```sql
  UPDATE "documentRequest" dr
  SET "appointmentId" = a.id
  FROM "appointment" a
  WHERE a."documentRequestId" = dr.id
    AND dr."appointmentId" IS NULL;
  ```

  Without this, every pre-existing booking shows "Continue" in the requests
  list and is misclassified by the chooser.
- No `AppointmentDate` backfill. Existing appointments are valid; their dates
  need not exist in `AppointmentDate`. Consequence: rescheduling a legacy
  appointment to its current date is rejected until an admin opens that date.
  The QA checklist covers this.
- Existing `Pending` requests become eligible as cash requests; their students
  confirm cash once in the stepper before step 3 unlocks.

## Rules module

New file `src/lib/appointment-rules.ts`:

```ts
export const APPOINTMENT_LEAD_DAYS = 7;
export const APPOINTMENT_MAX_DAYS = 90;

export function parseDateOnly(value: string): Date;      // "YYYY-MM-DD" → local midnight
export function startOfLocalDay(date: Date): Date;
export function earliestBookableDate(today?: Date): Date;
export function latestBookableDate(today?: Date): Date;
export function isWithinBookingWindow(date: Date, today?: Date): boolean;

export function isTerminalRequest(input: {
  requestStatus: string;
  paymentStatus: string | null;
}): boolean;

export function canBookAppointment(input: {
  requestStatus: string;
  paymentStatus: string | null;
  paymentChannel: string | null;
  existingAppointmentStatus: string | null;
}): boolean;

export function isPaymentStepComplete(input: {
  paymentStatus: string | null;
  paymentChannel: string | null;
}): boolean;
```

All date comparisons are done on local-midnight values. The module is pure and
unit-tested; server actions and UI both call it so the rule exists once.

## Server surface

### Files

| File | Action |
|---|---|
| `prisma/schema.prisma` | Modify — add `AppointmentDate` |
| `src/lib/appointment-rules.ts` | Create — lead window, gating rules |
| `src/lib/appointment-rules.test.ts` | Create — unit tests |
| `src/lib/payment-events.ts` | Modify — `METHOD_SELECTED`, `student_flow`, `method` namespace |
| `src/lib/payment-events.test.ts` | Modify — cover the new event type/source/id |
| `src/lib/email.ts` | Create — Resend wrapper for student emails |
| `src/components/emails/request-received.tsx` | Create |
| `src/components/emails/payment-received.tsx` | Create |
| `src/components/emails/appointment-confirmed.tsx` | Create |
| `src/components/emails/request-progress.tsx` | Create |
| `src/app/(student)/dashboard/requests/[id]/page.tsx` | Create — stepper page |
| `src/app/(student)/dashboard/requests/[id]/flow-data.ts` | Create — server-only query (no `"use server"`) |
| `src/app/(student)/dashboard/requests/[id]/RequestFlow.tsx` | Create — stepper shell |
| `src/app/(student)/dashboard/requests/[id]/DetailsStep.tsx` | Create |
| `src/app/(student)/dashboard/requests/[id]/PaymentStep.tsx` | Create — four-card channel picker |
| `src/app/(student)/dashboard/requests/[id]/AppointmentStep.tsx` | Create |
| `src/app/(student)/dashboard/requests/flow-actions.ts` | Create — `selectCashPayment`, available dates |
| `src/app/(student)/dashboard/requests/actions.ts` | Modify — return request id, honour `submitToken`, email on create |
| `src/app/(student)/dashboard/requests/new/NewRequestForm.tsx` | Modify — redirect to the new stepper |
| `src/app/(student)/dashboard/requests/RequestsList.tsx` | Modify — "Continue" CTA into stepper |
| `src/app/(student)/dashboard/payments/actions.ts` | Modify — `startOnlinePayment(paymentId, channel)`, cancel URL |
| `src/app/(student)/dashboard/payments/PaymentActions.tsx` | Modify — link to stepper, accept `documentRequestId` |
| `src/app/(student)/dashboard/payments/PaymentsList.tsx` | Modify — pass `documentRequestId` to `PaymentActions` |
| `src/app/(student)/dashboard/payments/success/page.tsx` | Modify — "Continue to appointment" CTA |
| `src/app/(student)/dashboard/appointments/actions.ts` | Modify — new eligibility, date validation, rebook, link fix |
| `src/app/(student)/dashboard/appointments/AppointmentsList.tsx` | Modify — reschedule calendar uses open dates and 7–90 window |
| `src/app/(student)/dashboard/appointments/new/BookingForm.tsx` | Delete — superseded by `EligibleRequestChooser.tsx` |
| `src/app/(student)/dashboard/appointments/new/page.tsx` | Modify — render `EligibleRequestChooser` |
| `src/app/(student)/dashboard/appointments/new/EligibleRequestChooser.tsx` | Create — list eligible requests, link to stepper |
| `src/components/dashboard/flow-step-indicator.tsx` | Create — stepper header extracted from the old `BookingForm` styling |
| `src/app/(admin)/admin/appointments/actions.ts` | Modify — availability CRUD, clear `appointmentId` on cancel |
| `src/app/(admin)/admin/appointments/page.tsx` | Modify — tabs |
| `src/app/(admin)/admin/appointments/AppointmentsTabs.tsx` | Create — tabs shell |
| `src/app/(admin)/admin/appointments/AvailabilityManager.tsx` | Create — calendar editor |
| `src/app/(admin)/admin/requests/actions.ts` | Modify — select student email, progress email on transition, auto-cancel on reject |
| `src/app/(admin)/admin/payments/actions.ts` | Modify — auto-cancel appointment on refund |
| `src/lib/payments.ts` | Modify — progress email on paid, select `user.email`, ignore stale cash failures |
| `src/lib/payments.test.ts` | Modify — cover the cash-failure no-op and email mock |

### `src/lib/payment-events.ts` (modified)

The cash choice is recorded with the existing event system, which needs three
small additions:

```ts
PAYMENT_EVENT_TYPES   += "METHOD_SELECTED"
PAYMENT_EVENT_SOURCES += "student_flow"
ExternalEventNamespace += "method"
buildExternalEventId suffix union += "cash"
```

No schema change is needed: `PaymentEvent.externalEventId` is already unique,
and `recordPaymentEvent` already uses `skipDuplicates`, so retries are safe.

### `flow-data.ts` (server-only query module)

```ts
getRequestFlow(requestId: string)
```

A plain server-only async function (not a `"use server"` action). Requires a
student session and ownership. Returns the request with `documentType`,
`payment` (including `events`), and the **`Appointment` row looked up by
`documentRequestId`** — not through `DocumentRequest.appointmentId`, which is
nulled on cancellation. That lookup is the source of truth for step 3, so a
`Cancelled` row is distinguishable from "never booked". Also returns computed
`steps`, `isPaymentStepComplete`, `isTerminalRequest`, and `nextStep`. Returns
`null` for a missing or foreign request; the page calls `notFound()`.

### `flow-actions.ts`

```ts
selectCashPayment(paymentId: string)
```

- Requires student ownership.
- Rejects unless `canStartCheckout(payment.status, request.status)`.
- If `providerCheckoutId` is set, cancels the open Xendit session first and
  ignores failures. This makes the abandoned link unpayable.
- In one transaction: set `payment.channel = "CASH"`,
  `payment.method = "Cash"`, `failureReason = null`;
  if the current status is `Failed`, also set `status = "Pending"`; then write a
  `METHOD_SELECTED` `PaymentEvent` with
  `fromStatus` / `toStatus` reflecting that change (or the unchanged status),
  `metadata: { method: "Cash", channel: "CASH" }`, `actor` = student,
  `source: "student_flow"`, and
  `externalEventId = buildExternalEventId("method", `${paymentId}:${payment.status}`, "cash")`.
  Including the previous status in the reference means a later recovery from
  `Failed` writes a second, distinct event, while repeated clicks in the same
  state still dedupe.
- Idempotent: the unique `externalEventId` prevents duplicates.
- Returns `{ success: true }`.

```ts
getAvailableAppointmentDates()
```

Returns `AppointmentDate` rows with `isOpen = true` and
`date >= earliestBookableDate()` and `date <= latestBookableDate()`, sorted
ascending, as `{ date: string }[]`. Format dates with date-fns
`format(date, "yyyy-MM-dd")` (local), never `toISOString()`, which would shift
to the previous day in Asia/Manila.

### `createDocumentRequest` (modified)

This is the entry point into the new flow and needs three changes:

- Read `submitToken` from the form data. The client already sends it and
  `DocumentRequest.submitToken` is unique, but the server currently ignores it.
- Persist the token, and return `{ success: true, requestId }`.
- On a `P2002` for `submitToken`, look up the request by token, verify it
  belongs to the session user, and return its id — a retried submit is
  idempotent instead of a duplicate.

`NewRequestForm` then redirects to `/dashboard/requests/${requestId}` instead of
the requests list. If the response is lost and the user submits again, the same
token returns the same request id.

Send the `request-received` email after the transaction commits, wrapped so a
mail failure cannot roll back the request.

### `createAppointment` (modified)

Signature stays `createAppointment(documentRequestId, date, timeSlot)`.

Validation order:

1. Student session; request belongs to the student.
2. Load the request **and its existing appointment by `documentRequestId`**
   (the same lookup `flow-data` uses).
3. Handle the existing row:
   - `Scheduled` → reject "This request already has an appointment";
   - `Completed` / `No-show` → reject "This request can no longer be rebooked";
   - `Cancelled` or none → continue.
4. `canBookAppointment` with `existingAppointmentStatus` — request status,
   payment status/channel, and not terminal.
5. `timeSlot` is `AM` or `PM`.
6. `parseDateOnly(date)` is a valid date within the booking window.
7. An `AppointmentDate` exists for that date with `isOpen = true`.
8. Create the appointment, or update the `Cancelled` row back to `Scheduled`
   with the new date/slot and cleared `notes`. Set
   `DocumentRequest.appointmentId`, create the in-app notification, and send the
   email. Add a `P2002` catch on `documentRequestId` as a concurrency fallback
   with the same friendly message.

### `rescheduleAppointment` (modified)

Uses the same validation as booking: `parseDateOnly`, the 7–90 day window, and
an open `AppointmentDate` for the target date. The `RescheduleDialog` calendar
in `AppointmentsList.tsx` is fed by `getAvailableAppointmentDates()` so the UI
and the server agree. The existing `Scheduled`-only check stays.

### `startOnlinePayment` (modified)

- Signature becomes `startOnlinePayment(paymentId, channel)` where `channel` is
  `GCASH`, `PAYMAYA`, or `QRPH`; anything else is rejected server-side.
- Records `payment.channel` and `payment.provider = "xendit"`, and cancels a
  previous session when the channel changed.
- Cancel URL becomes
  `${baseUrl}/dashboard/requests/${payment.documentRequestId}?step=payment`.
- Success URL stays `/dashboard/payments/success?paymentId=...` so the existing
  amount validation, webhook reconciliation, and mismatch handling are reused.
- Everything else about the Xendit call, amount handling, and webhook lives in
  `2026-11-30-xendit-payments-design.md`.

### Admin availability actions

```ts
getAppointmentDates(from: string, to: string)
setAppointmentDate(date: string, isOpen: boolean)
```

`setAppointmentDate` upserts by date:

- Normalizes to local midnight.
- Rejects `isOpen = true` when the date is before `earliestBookableDate()` or
  after `latestBookableDate()`.
- Allows `isOpen = false` at any time.
- Revalidates `/admin/appointments` and the student stepper path.
- Requires `requireAdmin()`.

The existing `getAllAppointments` and `updateAppointmentStatus` are updated to
call `requireAdmin()` directly — layout guards do not protect server actions
from direct invocation, and `updateAppointmentStatus` gains a new write. When
the new status is `Cancelled`, it also clears `DocumentRequest.appointmentId` in
the same transaction so the student's stepper reflects the cancellation.

## UI

### Stepper page — `/dashboard/requests/[id]`

Server component, wrapped by the existing student dashboard layout.

Layout:

- Header: "Complete your order", document name, request reference, and total.
- Horizontal stepper: **Details → Payment → Appointment**, with completed
  steps showing a check and the current step highlighted. Same visual language
  as the existing booking `StepIndicator`.
- One step panel visible at a time; completed steps remain clickable. Step 3 is
  disabled until `isPaymentStepComplete && !isTerminalRequest`; steps 2–3 are
  disabled whenever `isTerminalRequest` is true, with a status banner instead.

**Step 1 — Details.** Read-only card: document type, quantity, unit price,
total, notes, requested date (`createdAt`). Primary button "Continue to
payment".

**Step 2 — Payment.**

- If `Paid`: green confirmation with amount, channel label, and paid date;
  button "Continue to appointment".
- Otherwise: amount due and a 2×2 grid of channel cards — **GCash**, **Maya**,
  **QR Ph**, **Cash at pickup** — matching the NBI screen. Each card is a
  bordered button with an icon and label, a selected state (`aria-pressed`), and
  one primary button below the grid that is disabled until a card is selected:
  - **Continue to GCash** / **Continue to Maya** — calls
    `startOnlinePayment(payment.id, channel)` and redirects to the returned
    `checkoutUrl`. Shows a spinner and disables the cards while redirecting.
  - **Show QR code** — same call with `QRPH`. Hidden when
    `payment.amount > 50_000`.
  - **Pay in cash at pickup** — calls `selectCashPayment(payment.id)` and
    advances to step 3. Copy clarifies that the payment stays pending until the
    admin confirms it at pickup.
- The selected card on load is `payment.channel`, so a resumed session shows the
  same choice. Switching channel relocks step 3 until the new payment is
  confirmed; the previous Xendit session is cancelled.
- If `Failed`: show `failureReason` above the grid and keep every card usable.
- Backing out of the hosted page returns to step 2 with the same card selected
  and no error state.

**Step 3 — Appointment.**

- Calendar limited to `getAvailableAppointmentDates()`. Dates outside the
  window and unopened dates are disabled.
- AM / PM radio group, same labels as today.
- Confirmation card summarising document, date, and session, then
  **Confirm appointment**.
- Empty state when no dates are open: "No pickup dates are open yet. Please
  check back later." with a link back to the dashboard.
- If a `Scheduled` appointment already exists: show the booked date/session
  plus links to reschedule and cancel on `/dashboard/appointments`.
- If the appointment is `Cancelled`: show a "Book a new date" state that
  reuses the same calendar; confirming updates the cancelled row back to
  `Scheduled`.
- If the appointment is `Completed` or `No-show`: show a read-only terminal
  message with no calendar.

After booking: success state with "View my appointments" and "Back to
dashboard".

### Requests list

- Replace the "Book Appointment" button with a single **Continue** button that
  links to `/dashboard/requests/[id]` when the request is active
  (`Pending` / `Processing` / `Ready`) and has no `Scheduled` appointment —
  including when a previous appointment was `Cancelled`, so the student can
  rebook.
- When a `Scheduled` appointment exists, keep showing its date and session.
- `isTerminalRequest` true (including `Completed` requests and
  `Refunded`/`Cancelled` payments) shows the status with no Continue button.
- Keep the payment badge column unchanged.

### Payments page

- `PaymentActions` "Pay" becomes a link to
  `/dashboard/requests/[documentRequestId]?step=payment` instead of starting
  checkout inline. `startOnlinePayment` remains the single checkout entry
  point, called from the stepper.
- The page remains a history/receipts view.

### Appointments new (fallback chooser)

`/dashboard/appointments/new` remains a valid URL. Its content becomes a
**Continue a request** chooser: list requests where
`canBookAppointment && !isTerminalRequest` and link each to
`/dashboard/requests/[id]` without a `step` parameter, so the stepper's own
default-step logic (including the cash confirmation) decides where to land. The
label deliberately avoids "eligible to book", because a request may still need
the cash acknowledgement in step 2. `getEligibleRequests` is updated to use
`canBookAppointment` and `isTerminalRequest` instead of `status = "Ready"`.
`BookingForm.tsx` is deleted and replaced by `EligibleRequestChooser.tsx`;
booking UI lives only in the stepper. No route is removed.

### Admin availability — `/admin/appointments`

- Page gains two tabs: **Appointments** (existing manager) and **Availability**.
- `AvailabilityManager`:
  - Month calendar using the existing `Calendar` component.
  - Open dates: primary-tinted; closed dates: muted. Dates before
    `earliestBookableDate()` or after `latestBookableDate()` show as
    "Outside booking window".
  - Clicking a date toggles open/closed immediately (optimistic update).
    Closing is always allowed, including inside the lead window. **Opening** is
    disabled for dates outside the window, matching the server guard.
  - No notes, capacity, or bulk actions — just open or closed.
  - Legend: Open · Closed · Outside booking window.
  - Server guard rejects opening dates before the lead window even if the UI is
    bypassed.

## Notifications

### In-app

Existing notifications already cover payment paid/failed and appointment
scheduled/cancelled/rescheduled. No new types are required. `METHOD_SELECTED`
is a payment event only; it does not create a notification.

### Email

A new `src/lib/email.ts` wraps Resend:

```ts
export async function sendStudentEmail(input: {
  to: string;
  subject: string;
  react: React.ReactElement;
}): Promise<void>;
```

- Uses `RESEND_API_KEY`, `EMAIL_SENDER_NAME`, `EMAIL_SENDER_ADDRESS` — the same
  env vars as auth email.
- Logs and swallows errors so a mail failure never breaks a request, payment,
  or booking.
- No-ops with a warning when the API key is missing (local development).

| Trigger | Template | Sent from |
|---|---|---|
| Request created | `request-received.tsx` | `createDocumentRequest` |
| Payment becomes `Paid` (webhook, return page, admin cash confirm) | `payment-received.tsx` | `confirmPaymentPaid` only — `adminMarkPaymentPaid` delegates to it, so the email is sent once |
| Appointment booked | `appointment-confirmed.tsx` | `createAppointment` |
| Request status changes to `Processing`, `Ready`, or `Completed` | `request-progress.tsx` | `updateRequestStatus` in `admin/requests/actions.ts`; its query must add `user.email` to the select |

Email is sent only on an actual transition, mirroring the existing
idempotency rule: `confirmPaymentPaid` returns `true` only when the row moved to
`Paid`, and the email is sent only in that branch. The admin path does not send
a second email because it calls the same function.

`confirmPaymentPaid`'s query in `src/lib/payments.ts` must add `user.email` to
its select (it currently selects only `studentProfile.id`). `updateRequestStatus`
needs the same addition, and must compare the current status before writing so
the progress email is sent only on a real transition, not on a repeated click. `src/lib/email.ts` reuses the exported
`getResendClient()` from `src/lib/auth.ts` rather than constructing a second
client.

No new in-app notification types are required; the existing payment and
appointment notifications already cover these events.

## Security and error handling

- Every student action re-checks the session and request ownership; never trust
  the request id from the client.
- New admin availability actions, and the existing `getAllAppointments` /
  `updateAppointmentStatus`, call `requireAdmin()` directly.
- Date and slot validation happens server-side; the calendar is a convenience.
- The cash path is idempotent through the unique `externalEventId`.
- `createAppointment` relies on the unique `documentRequestId` to prevent double
  booking under concurrent requests and maps `P2002` to a friendly message.
- Closing a date does not cancel existing appointments; admins use the existing
  appointment cancel action for that.
- Email failures are logged, never surfaced to the student.

## Testing

### Unit — `src/lib/appointment-rules.test.ts`

- `parseDateOnly` returns local midnight and rejects malformed input.
- Exactly `today + 7` is bookable; `today + 6` is not.
- `today + 90` is bookable; `today + 91` is not.
- `canBookAppointment` is true for `Paid` regardless of channel.
- True for `channel = "CASH"` + `Pending` with no appointment or a `Cancelled`
  appointment.
- False for `Pending` with `channel = "GCASH"`, and for any `Failed`,
  `Refunded`, or `Cancelled` payment.
- False for `Pending` with `channel = null`.
- False when `existingAppointmentStatus` is `Scheduled`, `Completed`, or
  `No-show`.
- False when `isTerminalRequest` is true (`Rejected` / `Cancelled` / `Completed`
  request, or `Refunded` / `Cancelled` payment).
- `isPaymentStepComplete` is true for `Paid`, or for `Pending` + `channel =
  "CASH"`; false for `Failed` even when cash was chosen, and false for `Pending`
  with `channel = null` or an online channel; accepts a `null` payment status.

### Unit — `src/lib/payments.test.ts`

- `confirmPaymentFailed` is a no-op when `payment.channel === "CASH"` (no status
  change, no notification).
- The paid path sends one email; the email module is mocked so the suite stays
  offline.

### Unit — `src/lib/payment-events.test.ts`

- `METHOD_SELECTED` is an accepted event type and `student_flow` an accepted
  source.
- `buildExternalEventId("method", id, "cash")` produces a stable, unique id.

### Manual QA

1. Submit a new request → lands on `/dashboard/requests/[id]`, step 2 active,
   step 3 disabled.
2. Pick GCash in the channel grid → Xendit sandbox → pay → success page →
   "Continue to appointment" → step 3 unlocked; booking succeeds.
3. Pick Maya and QR Ph in turn; confirm each hosted page shows only the chosen
   channel and the payment records that channel.
4. Choose cash → step 3 unlocks immediately; payment stays `Pending` in the
   payments list; admin marks paid.
5. Back out of Xendit checkout → returns to step 2 with no cancelled note and
   the same card still selected.
6. Calendar hides unopened dates and dates inside 7 days.
7. Admin opens/closes dates; the student calendar reflects it after refresh.
8. Admin cannot open a date 6 days out.
9. Duplicate booking attempt (double submit) is rejected with a friendly
   message.
10. Cancel an appointment, then rebook → the same row returns to `Scheduled`
    and the stepper shows the new date.
11. Reschedule to a closed date is rejected by the server.
12. A pre-existing `Pending` cash payment is backfilled to `channel = "CASH"`
    and opens step 3 without asking again.
13. A `Rejected` or `Completed` request shows a status banner with no
    payment/booking steps.
14. Requests list shows "Continue" until booked, then the appointment; a
    backfilled legacy booking shows its appointment, not "Continue".
15. Rescheduling a legacy appointment requires its target date to be opened
    first.
16. Choose GCash, then switch to cash → the GCash link is dead, the payment
    stays `Pending`/`CASH`, and step 3 remains unlocked.
17. Choose cash, then let an abandoned online session expire → the payment
    stays `Pending`/`CASH` and step 3 remains unlocked.
18. Reject a request or refund its payment → a `Scheduled` appointment becomes
    `Cancelled` and the student sees the cancellation.
19. Emails arrive for request created, payment paid, and appointment booked;
    a bad API key does not break the action.

## Suggested implementation order

The scope is one coherent flow, but it should be built in five reviewable
phases so each lands with tests:

1. **Prerequisites + schema** — `AppointmentDate` model and migration,
   `payment-events` additions, `createDocumentRequest` returns an id and
   honours `submitToken`, `appointment-rules.ts` + tests.
2. **Student stepper** — `flow-data`, `flow-actions`, the page and its four
   components, requests-list CTA, payments/success links.
3. **Appointment rules** — new eligibility, 7–90 day window, rebooking,
   reschedule parity, fallback chooser.
4. **Admin availability** — tabs and calendar editor (the table already exists
   from phase 1).
5. **Emails** — `email.ts`, four templates, wiring and failure handling.

Phase 1 is a hard prerequisite for phases 2–5. Phases 3–5 can land in any
order after it.

`2026-11-30-xendit-payments-design.md` lands **before** phase 2. It owns the
`Payment.channel` column, the `startOnlinePayment(paymentId, channel)`
signature, and the success-page confirmation logic that step 2 calls into.
Phases 3–5 do not depend on it.

## Risks and open items

- **Timezone:** date-only values use local server time, matching existing
  appointments. If the server runs outside Asia/Manila, the 7-day boundary can
  shift by hours. Accepted for now; a follow-up can standardise on UTC dates.
- **No cash default:** `channel` starts `null`, so no request is bookable until
  the student picks a channel. This replaces the old `method = "Cash"` default,
  which made every new request technically bookable before the student saw the
  payment step.
- **Abandoned online checkout:** switching channels or switching to cash cancels
  the open Xendit session, so the old link cannot be paid. If a cancel call
  fails, a later completion callback for a session no longer stored on the
  payment is logged and ignored; the money is still reconcilable in the Xendit
  dashboard because `reference_id` is the payment id.
- **Email volume:** each transition sends one email; no batching. Acceptable at
  current scale.
- **No capacity:** two students can book the same date and session. Per the
  locked decision, capacity is out of scope.

## File summary

New: `AppointmentDate` model, `appointment-rules.ts` (+ test), `email.ts`,
four email templates, the stepper page with `flow-data.ts`, `flow-actions.ts`
and its four components, `flow-step-indicator.tsx`, `EligibleRequestChooser.tsx`,
`AvailabilityManager.tsx`, `AppointmentsTabs.tsx`.

Modified: `payment-events.ts` (+ test), request creation and `NewRequestForm`,
requests list, payments actions, `PaymentsList` and `PaymentActions`, success
page, appointments actions, `appointments/new/page.tsx` and `AppointmentsList`,
admin appointments page/actions, admin requests actions, admin payments actions,
`payments.ts` (+ test).

Deleted: `BookingForm.tsx`, superseded by `EligibleRequestChooser.tsx`.

No routes are deleted; every existing URL keeps working.
