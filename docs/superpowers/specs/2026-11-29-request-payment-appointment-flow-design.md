# Request → Payment → Appointment Flow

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
2. Pay online or choose to pay cash at pickup.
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
  even after booking. The requests list and dashboard read that relation.
- There is no notion of bookable dates; any date within 30 days is accepted.
- Email exists only for authentication flows (`Resend` in `src/lib/auth.ts`).
  In-app notifications already cover payment and appointment events.

## Locked decisions

| Decision | Choice |
|---|---|
| Flow shape | One per-request stepper page: `/dashboard/requests/[id]` |
| Appointment gate | `payment.status = "Paid"` **or** `payment.method = "Cash"` |
| Admin `Ready` | No longer gates booking; remains an admin fulfilment status |
| Bookable dates | Admin explicitly opens dates; no per-slot capacity |
| Earliest date | 7 days from today, enforced on both admin and student sides |
| Latest date | 90 days from today |
| Time slots | Existing `AM` / `PM` |
| Cash | Student confirms "Pay in cash at pickup" in step 2; payment stays `Pending` until an admin marks it `Paid` |
| Existing pages | Kept; roles adjusted so actions happen in one place |
| Request fields | Unchanged: document type, quantity, notes |

## Non-goals

- Per-date or per-slot capacity limits.
- Recurring weekly availability templates or holiday calendars.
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
/dashboard/requests/[id]  ── stepper ──────────────────────────────┐
   Step 1  Details      always complete                             │
   Step 2  Payment      Pay online ──► PayMongo ──► success page ───┤
                        Pay cash   ──► method = Cash, step done     │
   Step 3  Appointment  enabled dates ≥ today + 7, AM/PM            │
        │                                                           │
        ▼                                                           │
   Appointment created; request stays Pending for admin fulfilment ◄┘
```

### Step rules

| Step | Complete when |
|---|---|
| 1. Details | The request exists |
| 2. Payment | `payment.status = "Paid"`, or the student recorded a cash choice (`METHOD_SELECTED` payment event with `method: "Cash"`) |
| 3. Appointment | `appointment` exists |

The default step on page load is the first incomplete step. `?step=` may
override it for deep links and returns from PayMongo; the server still validates
that the step is allowed.

### Appointment eligibility

`canBookAppointment` returns true only when **all** hold:

- The request status is not `Rejected`, `Cancelled`, or `Completed`.
- The request has no appointment.
- `payment.status = "Paid"` **or** `payment.method = "Cash"`.

A `Paid` online payment unlocks booking immediately. A cash request unlocks
booking as soon as the method is `Cash` — which is the default — so cash
students never wait for an admin. The stepper still presents step 2 first
because the step is only marked complete after the explicit cash confirmation.

### Date rules

- A date is bookable when it is between `today + 7` and `today + 90`
  (inclusive) **and** an `AppointmentDate` row exists with `isOpen = true`.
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
  note      String?                   // e.g. "Holiday", "Half day"
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([date])
  @@map("appointmentDate")
}
```

Deliberately **no** relation to `Appointment` and **no** capacity column:
availability is a simple on/off calendar. Existing appointments are unaffected
when a date is closed.

### No other schema changes

- `Appointment` keeps `date`, `timeSlot`, `status`.
- `Payment` keeps `method` and `status`. Cash choice is recorded as a
  `PaymentEvent`, not a new column.
- `DocumentRequest` is unchanged.

### Bug fix: appointment link

`createAppointment` must set **both** sides in one transaction:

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
- No backfill. Existing appointments are valid; their dates need not exist in
  `AppointmentDate`.
- Existing `Pending` requests become bookable as cash requests, which matches
  the "cash books right away" decision.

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

export function canBookAppointment(input: {
  requestStatus: string;
  paymentStatus: string | null;
  paymentMethod: string | null;
  hasAppointment: boolean;
}): boolean;

export function isPaymentStepComplete(input: {
  paymentStatus: string;
  cashChosen: boolean;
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
| `src/lib/email.ts` | Create — Resend wrapper for student emails |
| `src/components/emails/request-received.tsx` | Create |
| `src/components/emails/payment-received.tsx` | Create |
| `src/components/emails/appointment-confirmed.tsx` | Create |
| `src/components/emails/request-progress.tsx` | Create |
| `src/app/(student)/dashboard/requests/[id]/page.tsx` | Create — stepper page |
| `src/app/(student)/dashboard/requests/[id]/RequestFlow.tsx` | Create — stepper shell |
| `src/app/(student)/dashboard/requests/[id]/DetailsStep.tsx` | Create |
| `src/app/(student)/dashboard/requests/[id]/PaymentStep.tsx` | Create |
| `src/app/(student)/dashboard/requests/[id]/AppointmentStep.tsx` | Create |
| `src/app/(student)/dashboard/requests/flow-actions.ts` | Create — flow queries and actions |
| `src/app/(student)/dashboard/requests/actions.ts` | Modify — email on create; accept `submitToken` |
| `src/app/(student)/dashboard/requests/RequestsList.tsx` | Modify — "Continue" CTA into stepper |
| `src/app/(student)/dashboard/payments/actions.ts` | Modify — cancel URL, reuse guard |
| `src/app/(student)/dashboard/payments/PaymentActions.tsx` | Modify — link to stepper |
| `src/app/(student)/dashboard/payments/success/page.tsx` | Modify — "Continue to appointment" CTA |
| `src/app/(student)/dashboard/appointments/actions.ts` | Modify — new eligibility, date validation, link fix |
| `src/app/(student)/dashboard/appointments/new/BookingForm.tsx` | Modify — eligibility copy, link to stepper |
| `src/app/(admin)/admin/appointments/actions.ts` | Modify — availability CRUD |
| `src/app/(admin)/admin/appointments/page.tsx` | Modify — tabs |
| `src/app/(admin)/admin/appointments/AppointmentsTabs.tsx` | Create — tabs shell |
| `src/app/(admin)/admin/appointments/AvailabilityManager.tsx` | Create — calendar editor |
| `src/lib/payments.ts` | Modify — progress email on paid |
| `src/lib/notifications.ts` | Modify — new types if needed |

### `flow-actions.ts`

```ts
getRequestFlow(requestId: string)
```

Server-side read used by the page. Requires a student session and ownership.
Returns the request with `documentType`, `payment` (including `events`), and
`appointment`, plus computed `steps` and `nextStep`. Throws `notFound()` on a
missing or foreign request.

```ts
selectCashPayment(paymentId: string)
```

- Requires student ownership.
- Rejects unless `canStartCheckout(payment.status, request.status)`.
- In one transaction: set `payment.method = "Cash"`, `failureReason = null`,
  and write a `METHOD_SELECTED` `PaymentEvent` with
  `metadata: { method: "Cash" }`, `actor` = student,
  `source: "student_flow"`, and
  `externalEventId = buildExternalEventId("method", paymentId, "cash")`.
- Idempotent: the unique `externalEventId` prevents duplicates.
- Returns `{ success: true }`.

```ts
getAvailableAppointmentDates()
```

Returns `AppointmentDate` rows with `isOpen = true` and
`date >= earliestBookableDate()` and `date <= latestBookableDate()`, sorted
ascending, as `{ date: string; note: string | null }[]` with `date` formatted
`YYYY-MM-DD`.

### `createAppointment` (modified)

Signature stays `createAppointment(documentRequestId, date, timeSlot)`.

Validation order:

1. Student session; request belongs to the student.
2. `canBookAppointment` — request status, no existing appointment, paid or cash.
3. `timeSlot` is `AM` or `PM`.
4. `parseDateOnly(date)` is a valid date within the booking window.
5. An `AppointmentDate` exists for that date with `isOpen = true`.
6. Insert appointment + update `DocumentRequest.appointmentId` in one
   transaction, then create the in-app notification and send the email.
7. Catch Prisma `P2002` on `documentRequestId` and surface
   "This request already has an appointment."

### `startOnlinePayment` (modified)

- Cancel URL becomes
  `${baseUrl}/dashboard/requests/${payment.documentRequestId}?step=payment&canceled=1`.
- Success URL stays `/dashboard/payments/success?paymentId=...` so the existing
  amount validation, webhook reconciliation, and mismatch handling are reused.
- No other logic changes.

### Admin availability actions

```ts
getAppointmentDates(from: string, to: string)
setAppointmentDate(date: string, isOpen: boolean, note?: string | null)
```

`setAppointmentDate` upserts by date:

- Normalizes to local midnight.
- Rejects `isOpen = true` when the date is before `earliestBookableDate()` or
  after `latestBookableDate()`.
- Allows `isOpen = false` at any time.
- Revalidates `/admin/appointments` and the student stepper path.
- Requires `requireAdmin()`.

## UI

### Stepper page — `/dashboard/requests/[id]`

Server component, wrapped by the existing student dashboard layout.

Layout:

- Header: "Complete your order", document name, request reference, and total.
- Horizontal stepper: **Details → Payment → Appointment**, with completed
  steps showing a check and the current step highlighted. Same visual language
  as the existing booking `StepIndicator`.
- One step panel visible at a time; completed steps remain clickable, future
  steps are disabled until their gate passes.

**Step 1 — Details.** Read-only card: document type, quantity, unit price,
total, notes, requested date. Primary button "Continue to payment".

**Step 2 — Payment.**

- If `Paid`: green confirmation with amount, method, and paid date; button
  "Continue to appointment".
- Otherwise: amount due and two actions:
  - **Pay online** — calls `startOnlinePayment(payment.id)` and redirects to the
    returned `checkoutUrl`. Shows a spinner while redirecting.
  - **Pay in cash at pickup** — calls `selectCashPayment(payment.id)` and
    advances to step 3. Copy clarifies that the payment stays pending until the
    admin confirms it at pickup.
- If `Failed`: show `failureReason` and let the student retry online or switch
  to cash.
- If `?canceled=1`: show a muted "Checkout cancelled — you can try again" note.

**Step 3 — Appointment.**

- Calendar limited to `getAvailableAppointmentDates()`. Dates outside the
  window and unopened dates are disabled.
- AM / PM radio group, same labels as today.
- Confirmation card summarising document, date, and session, then
  **Confirm appointment**.
- Empty state when no dates are open: "No pickup dates are open yet. Please
  check back later." with a link back to the dashboard.
- If an appointment already exists: show the booked date/session plus links to
  reschedule and cancel on `/dashboard/appointments`.

After booking: success state with "View my appointments" and "Back to
dashboard".

### Requests list

- Replace the "Book Appointment" button with a single **Continue** button that
  links to `/dashboard/requests/[id]` whenever an appointment does not exist.
- When an appointment exists, keep showing its date and session.
- Keep the payment badge column unchanged.

### Payments page

- `PaymentActions` "Pay" becomes a link to
  `/dashboard/requests/[documentRequestId]?step=payment` instead of starting
  checkout inline. `startOnlinePayment` remains the single checkout entry
  point, called from the stepper.
- The page remains a history/receipts view.

### Appointments new (fallback)

`/dashboard/appointments/new` remains a valid URL. Its content becomes an
eligible-request chooser: list requests where `canBookAppointment` is true and
link each to `/dashboard/requests/[id]?step=appointment`. The duplicated
booking form is removed from this page; booking UI lives only in the stepper.

### Admin availability — `/admin/appointments`

- Page gains two tabs: **Appointments** (existing manager) and **Availability**.
- `AvailabilityManager`:
  - Month calendar using the existing `Calendar` component.
  - Open dates: primary-tinted; closed dates: muted; dates inside the 7-day
    lead window: disabled with a tooltip.
  - Clicking a date toggles open/closed immediately (optimistic update).
  - Optional note field per date, edited from a small popover.
  - Legend: Open · Closed · Not yet bookable.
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
| Payment becomes `Paid` (webhook, return page, admin cash confirm) | `payment-received.tsx` | `confirmPaymentPaid` and the admin mark-paid action |
| Appointment booked | `appointment-confirmed.tsx` | `createAppointment` |
| Request status changes to `Processing`, `Ready`, or `Completed` | `request-progress.tsx` | Admin request status action |

Email is sent only on an actual transition, mirroring the existing idempotency
rule: `confirmPaymentPaid` returns `transitioned`, and email is sent only when
that is true. Subject lines are plain and action-oriented, e.g. "Your NBI
clearance request was received".

## Security and error handling

- Every student action re-checks the session and request ownership; never trust
  the request id from the client.
- Every admin action calls `requireAdmin()`.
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
- `canBookAppointment` is true for `Paid` regardless of method.
- True for `Cash` + `Pending`.
- False for `Online` + `Pending`, `Failed`, and `Cancelled`.
- False when an appointment exists or the request is `Rejected`/`Cancelled`/
  `Completed`.
- `isPaymentStepComplete` requires `Paid` or a recorded cash choice.

### Manual QA

1. New request → stepper opens on step 2; step 3 is disabled.
2. Pay online with a PayMongo test card → success page → "Continue to
   appointment" → step 3 unlocked; booking succeeds.
3. Choose cash → step 3 unlocks immediately; payment stays `Pending` in the
   payments list; admin marks paid.
4. Cancel PayMongo checkout → returns to step 2 with the cancelled note.
5. Calendar hides unopened dates and dates inside 7 days.
6. Admin opens/closes dates; the student calendar reflects it after refresh.
7. Admin cannot open a date 6 days out.
8. Duplicate booking attempt is rejected with a friendly message.
9. Requests list shows "Continue" until booked, then the appointment.
10. Emails arrive for request created, payment paid, and appointment booked;
    a bad API key does not break the action.

## Risks and open items

- **Timezone:** date-only values use local server time, matching existing
  appointments. If the server runs outside Asia/Manila, the 7-day boundary can
  shift by hours. Accepted for now; a follow-up can standardise on UTC dates.
- **Cash default:** `method` defaults to `Cash`, so a request is technically
  bookable before the student clicks the cash button. This is intentional
  ("cash books right away"); the stepper still presents payment first.
- **Abandoned online checkout:** switching to cash does not expire the PayMongo
  session. If the student later pays online, the webhook marks the payment
  `Paid` normally — acceptable, and no double charge occurs.
- **Email volume:** each transition sends one email; no batching. Acceptable at
  current scale.
- **No capacity:** two students can book the same date and session. Per the
  locked decision, capacity is out of scope.

## File summary

New: `AppointmentDate` model, `appointment-rules.ts` (+ test), `email.ts`,
four email templates, the stepper page and its four components,
`flow-actions.ts`, `AvailabilityManager.tsx`, `AppointmentsTabs.tsx`.

Modified: request creation (email), requests list (Continue), payments actions
and success page, appointments actions and fallback page, admin appointments
page/actions, `payments.ts` (email), `notifications.ts` (if new types are
needed).

No files are deleted; every existing route keeps working.
