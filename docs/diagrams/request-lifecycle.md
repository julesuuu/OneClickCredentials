# OneClickCredentials — Request Lifecycle

Scope: one `DocumentRequest` from explicit confirmation to completion,
rejection, or cancellation, including the payment and appointment states
that gate it. Selections are a browser draft until confirmation — that
stage creates no request row — and a verified payment (`Paid`) is distinct
from a confirmed-but-unpaid request.
Student onboarding, auth, and notification delivery are out of scope.

## 1. Request state machine

```mermaid
stateDiagram-v2
    direction TB

    [*] --> Pending : explicit student confirmation<br/>browser draft before this creates nothing<br/>one or more documents, ref OCC-YYYY-####

    Pending --> Pending : reconfirmed edit, same reference<br/>[Pending unpaid, not cash-confirmed,<br/>unbooked, checkout NONE/INACTIVE]<br/>revision increments, prices retained if set unchanged

    Pending --> Processing : Admin processes the request
    Processing --> Ready : Admin marks ready for pickup
    Ready --> Completed : Admin marks completed<br/>[payment = Paid]

    Pending --> Rejected : admin rejects<br/>reason required
    Processing --> Rejected : admin rejects<br/>reason required
    Ready --> Rejected : admin rejects<br/>reason required<br/>[payment not Paid/Refunded]

    Pending --> Cancelled : student cancels
    Processing --> Cancelled : student cancels
    Ready --> Cancelled : student cancels

    Completed --> [*]
    Rejected --> [*]
    Cancelled --> [*]

    note right of Rejected
        Rejection guard, all states:
        payment is not Paid or Refunded.
        A reason is required and stored as declineReason.
        A Pending or Failed payment becomes Cancelled.
        A Scheduled appointment becomes Cancelled.
    end note

    note left of Cancelled
        Student cancellation is refused when:
        payment is Paid or Refunded, or an appointment
        is Scheduled, Completed, or No-show.
        A Pending cash payment blocks nothing.
        Admin refund of a Paid payment also
        ends the request here.
    end note
```

## 2. Payment state machine

The request cannot be `Completed` until its payment is `Paid`, and a `Paid`
request can no longer be rejected or cancelled by the student.

```mermaid
stateDiagram-v2
    direction TB

    [*] --> Pending : payment created at confirmation<br/>chosen channel recorded<br/>cashConfirmed only for explicit CASH

    Pending --> Paid : Xendit webhook payment_session.completed<br/>return-page fallback<br/>Admin marks paid
    Failed --> Paid : Xendit webhook<br/>return-page fallback<br/>Admin marks paid
    Pending --> Failed : session expired<br/>webhook or return page
    Paid --> Refunded : Admin marks refunded<br/>refund completed manually in Xendit
    Pending --> Cancelled : request cancelled or rejected
    Failed --> Cancelled : request cancelled or rejected

    Paid --> [*]
    Refunded --> [*]
    Cancelled --> [*]

    note right of Pending
        Choosing Cash sets channel CASH and keeps
        status Pending; staff collect at pickup and
        mark it paid. A Failed payment is reset
        to Pending when Cash is selected instead.
        Online: the attempt is reserved before the provider
        call; ACTIVE/STARTING resumes, UNKNOWN locks
        changes until refresh/reconciliation, explicit
        end confirms INACTIVE. Only Paid is verified.
    end note

    note left of Paid
        Every transition writes a PaymentEvent.
        Webhook amounts must be PHP and equal the
        payment amount exactly; a mismatch is logged
        as an event and leaves the payment Pending.
    end note
```

## How to read this

- **Boxes** are stored status strings, not UI labels: `DocumentRequest.status`
  and `Payment.status`.
- **Unlabelled arrows into a box** (`[*] --> Pending`) are creation points.
- **Labels after `:`** name the actor and the action that triggers the change.
- **`[bracketed]` text** is a server-side guard — the transition is refused
  when the guard does not hold.
- **Notes** carry cross-cutting rules that apply to more than one arrow.
- `Completed`, `Rejected`, `Cancelled`, `Paid`, `Refunded` are terminal.
  Nothing re-opens them; a new request must be filed instead.

### Who can do what

| Action | Actor | Server guard |
| --- | --- | --- |
| Confirm request (creates status `Pending`) | Student with complete profile | Explicit confirmation only (drafts create nothing); at least one document; no overlapping active request for the same document type; duplicate-submit guard via `submitToken`; channel limit |
| Edit documents (`Pending → Pending`, same reference) | Student | Request `Pending`, payment `Pending`/`Failed`, no live appointment, `cashConfirmed` false, checkout `NONE`/`INACTIVE`; displayed revision must match |
| Cancel to `Cancelled` | Student | Not terminal; payment not `Paid`/`Refunded`; no `Scheduled`/`Completed`/`No-show` appointment; checkout `NONE`/`INACTIVE`; displayed revision must match |
| `Pending → Processing → Ready` | Admin | None beyond `requireAdmin()`; the order is enforced by the admin UI's single next-step button |
| `Ready → Completed` | Admin | `payment.status === "Paid"` |
| Reject to `Rejected` | Admin | Reason required; `payment.status` not `Paid`/`Refunded` |
| Refund `Paid → Refunded` | Admin | `payment.status === "Paid"`; request set to `Cancelled` unless already terminal |
| Book pickup | Student | Request not terminal; payment `Paid`, or `Pending` with `channel = CASH`; date open and within 0–90 days |
| Reschedule pickup | Student | Existing appointment `Scheduled`; new date open and within 0–90 days (no payment re-check) |
| Appointment `Scheduled → Completed / No-show / Cancelled` | Admin | Completed only for today or past; No-show only for past; Cancelled accepts an optional reason and unlinks the appointment |

The transition order `Pending → Processing → Ready` is a UI convention, not a
server invariant: `updateRequestStatus` accepts any non-`Completed` status. The
`Completed` payment gate and the rejection/cancellation checks are enforced in
the server actions.

## Source of truth

- `prisma/schema.prisma` — `DocumentRequest` (153), `DocumentRequestItem`
  (183), `Payment` (203), `PaymentEvent` (256), `Appointment` (295)
- `src/lib/payment-rules.ts` — paid/failed/cancel/refund/complete guards
- `src/lib/request-rules.ts` — `TERMINAL_REQUEST_STATUSES`, `canCancelRequest`,
  `canEditDocuments`, `CheckoutState`
- `src/app/(student)/dashboard/requests/[id]/flow-data.ts` — server-derived
  `revision`/`canEdit`/`canCancel`/`checkout` for the student flow
- `src/lib/appointment-rules.ts` — `canBookAppointment`, booking window,
  `isPaymentStepComplete`
- `src/app/(admin)/admin/requests/actions.ts` — `updateRequestStatus`,
  `rejectRequest`
- `src/app/(admin)/admin/requests/RequestRecordActions.tsx` — next-step map
- `src/app/(admin)/admin/payments/actions.ts` — mark paid, mark refunded
- `src/lib/request-confirmation.ts` — confirm/revise transaction;
  `src/app/(student)/dashboard/requests/actions.ts` — confirm, cancel
  (displayed revision, checkout must be `NONE`/`INACTIVE`)
- `src/app/(student)/dashboard/appointments/actions.ts` — book, cancel,
  reschedule
- `src/app/api/xendit/webhook/route.ts` and
  `src/app/(student)/dashboard/payments/success/page.tsx` — webhook and
  return-page transitions
- `src/lib/payments.ts` — `confirmPaymentPaid`, `confirmPaymentFailed`

## Deliberate exclusions

- No per-slot pickup capacity or conflict prevention; the UI only flags a
  slot as busy once 15+ pickups are `Scheduled` in it, and booking is not
  blocked.
- No admin notifications or email for request transitions; the `/admin` inbox
  is the admin channel.
- No bulk actions, CSV/PDF export, scheduled pickup reminders, or automated
  gateway refunds.
- Notification rows, `PaymentEvent` rows, and transactional email are side
  effects of the edges above, not separate states.
- `DocumentRequest.appointmentId` is nullable and is cleared when an
  appointment is cancelled; the appointment row itself keeps its terminal
  status.

## Consistency with `docs/diagrams/erd.md`

`erd.md` (and `erd.excalidraw`) are rebuilt from `prisma/schema.prisma`, so the
earlier discrepancies are resolved: online gateways are implemented (see §2),
`Payment` is created together with the request in `Pending`, the `Cancelled`
payment state and the admin-refund path to `Cancelled` above are the current
behaviour, and receipt uploads are retired (`Upload` has no `paymentId`).

`erd.md` documents stored columns and keys only. The lifecycles in §1–§2 are
application-enforced `String` status values, not DB enums or constraints —
the only enum in the schema is `CheckoutAttemptState`.
