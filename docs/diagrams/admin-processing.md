# OneClickCredentials — Admin Processing Flow

Scope: how registrar staff work the `/admin` area — the inbox, the
needs-attention queues, per-request actions, payment review, today's
pickups, and the two catalogs that feed the student flow (pickup dates and
document types). Student-side counterparts are in
[`student-journey.md`](student-journey.md); state machines are in
[`request-lifecycle.md`](request-lifecycle.md).

```mermaid
flowchart TD
    subgraph Registrar["Registrar (admin)"]
        entry(["Admin signs in<br/>admin layout runs requireAdmin<br/>superadmins land in account management instead"])
        inbox["Inbox /admin<br/>4 stat cards, Needs attention, today's pickups<br/>status breakdown and activity feed below, collapsed"]
        lookup["Workspace lookup<br/>find students by name, student number, or email<br/>find requests by reference number"]
        dAttention{"What needs attention?"}
        queueReq["Requests queue<br/>Pending to process, Ready for pickup<br/>search, filter by status or view, open record"]
        queuePay["Payments review<br/>requests whose payment is Pending<br/>amount awaiting review in the stat cards"]
        queueToday["Today's pickups<br/>Scheduled today, AM then PM<br/>first 5 also shown on the inbox"]
        record["Request record<br/>documents, payment, uploads, pickup<br/>full PaymentEvent history"]
        actReady["Mark ready for pickup<br/>Processing to Ready"]
        actReject["Reject request<br/>reason required before anything is saved"]
        payActions["Review payment<br/>mark Paid when cash is collected<br/>Pending or Failed only"]
        refundAct["Mark Refunded, Paid payments only<br/>refund finished manually in Xendit"]
        apptActions["Work today's pickups<br/>Completed, No-show, or Cancel<br/>each transition notifies the student"]
        avail["Pickup availability calendar<br/>open or close dates<br/>opening limited to today to +90 days"]
        docTypes["Document catalog<br/>create, edit name and price<br/>activate or deactivate a type"]
    end

    subgraph System["System guards and cascades"]
        dGate{"Payment Paid?"}
        guardReject{"Payment not Paid<br/>or Refunded?"}
        cascades["Cascades in one transaction<br/>payment state follows the action, with its event<br/>Scheduled pickup becomes Cancelled and is unlinked"]
        dateGuards{"Pickup date rules<br/>Completed: today or past<br/>No-show: past only"}
    end

    subgraph Student["Student observes"]
        completed(["Request Completed<br/>only reachable with payment Paid"])
        rejectedT(["Request Rejected<br/>reason stored and shown to the student"])
        cancelledT(["Request Cancelled<br/>non-terminal requests only"])
        notify["Student notified<br/>in-app notification, plus email on<br/>status, payment, and pickup changes"]
    end

    entry --> inbox
    inbox --> lookup
    lookup -- "Open a matched request" --> record
    inbox --> dAttention
    inbox -- "Also manages" --> avail
    inbox -- "Also manages" --> docTypes
    dAttention -- "Requests to process<br/>or ready for pickup" --> queueReq
    dAttention -- "Payments to review" --> queuePay
    dAttention -- "Pickups today" --> queueToday
    queueReq --> record
    queuePay --> payActions
    payActions --> record
    payActions -- "Paid payment, wrongly taken" --> refundAct
    refundAct --> cascades
    queueToday --> apptActions
    apptActions --> dateGuards
    dateGuards -- "Refused: wrong day" --> apptActions
    record --> actReady
    actReady --> notify
    record -- "Process request,<br/>Pending to Processing" --> notify
    record -- "Mark completed" --> dGate
    dGate -- "No: mark paid first" --> payActions
    dGate -- "Yes" --> completed
    completed --> notify
    record -- "Reject" --> guardReject
    guardReject -- "No: paid or refunded" --> record
    guardReject -- "Yes" --> actReject
    actReject --> cascades
    cascades -- "On rejection" --> rejectedT
    cascades -- "On refund" --> cancelledT
    rejectedT --> notify
    cancelledT --> notify
    notify --> inbox
```

## How to read this

- The diagram is a **work loop**, not a single request's diary: after each
  action the registrar returns to the inbox, and the counters and
  needs-attention items are recomputed on reload.
- **Diamonds** are server guards. A refused guard throws and the row/record
  is unchanged.
- **Right lane** is everything the student perceives: status changes,
  rejection reasons, payment and pickup effects — always via notification
  and email, never by the admin messaging directly.
- Two nodes are **configuration**, not queue work: pickup availability and
  the document catalog. They gate what students can do (diagram 1 of
  `student-journey.md`) but are never "needs attention" items.

### The inbox, precisely

`getAdminDashboardData` computes, in one `requireAdmin` call:

- **4 stat cards** — Active requests (`Pending` + `Processing`), Awaiting
  payment review (sum of `Pending` payment amounts), Students (with new this
  month), Document types available (`isActive`).
- **Needs attention** — only items with a count above zero:
  "Requests to process" (`Pending` count), "Ready for pickup" (`Ready`
  count), "Payments to review" (`Pending` payment count, linking to the
  requests page `view=review`).
- **Today's pickups** — `Scheduled` appointments for the Manila today,
  ordered AM/PM; the card shows upcoming ones (first 5) and links into the
  appointments page filtered to today with the booking preselected.
- **Collapsed below** — requests-by-status breakdown, inactive document
  type count, and the activity feed (recent requests, payments,
  appointments, and students merged by `updatedAt`).

### Per-request actions

| Action | Server guard | Side effects |
| --- | --- | --- |
| Process request (`Pending → Processing`) | `requireAdmin` only | Notification + status email |
| Mark ready (`Processing → Ready`) | `requireAdmin` only | Notification + status email; email includes pickup date/slot when one is `Scheduled` |
| Mark completed (`Ready → Completed`) | `payment.status === "Paid"` | Notification + status email |
| Reject (any active request) | Reason required; payment not `Paid`/`Refunded` | Request `Rejected` with `declineReason`; unpaid payment `Cancelled` + event; `Scheduled` pickup `Cancelled` and unlinked; notifications + email |
| Mark payment paid | Payment `Pending`/`Failed` | `confirmPaymentPaid` with `method: Cash`; notification + email |
| Mark payment refunded | Payment `Paid` | Payment `Refunded`; non-terminal request `Cancelled`; `Scheduled` pickup `Cancelled` and unlinked; notification + email |
| Pickup `Completed` | Appointment `Scheduled`; date today or past | Notification + email |
| Pickup `No-show` | Appointment `Scheduled`; date strictly past | Notification + email ("please rebook") |
| Pickup `Cancelled` | Appointment `Scheduled`; reason optional in UI and server | Pickup unlinked from the request; notification + email |

The one-step-at-a-time order (`Pending → Processing → Ready → Completed`) is
the admin UI's next-step button. `updateRequestStatus` itself accepts any
status except it refuses `Completed` without a `Paid` payment — the payment
gate is a server rule, the step order is a UI convention.

### Configuration surfaces

- **Pickup availability** (`/admin/availability`) is a calendar over
  `AppointmentDate`. Opening a date is limited to the bookable window
  (today to +90 days, Asia/Manila); closing a date (`isOpen = false`) is
  unrestricted. The actions live in
  `src/app/(admin)/admin/appointments/actions.ts`
  (`getAppointmentDates` / `setAppointmentDate`), not beside the page.
- **Document catalog** (`/admin/document-types`): create, edit (name,
  description, price, active flag), delete, and toggle active. Inactive
  types vanish from the student new-request form immediately; existing
  request items keep their snapshotted `unitPrice`.
- **Workspace lookup** on the inbox searches students (name, student
  number, email — staff profiles hidden by the account visibility scope)
  and requests (reference number substring), 10 results each.

## Source of truth

- `src/app/(admin)/admin/layout.tsx` — `requireAdmin` on every admin page;
  `src/lib/auth-guards.ts` — `requireAdmin`
- `src/app/(admin)/admin/page.tsx` — stat cards, Needs attention items and
  hrefs, today's pickups card; `src/app/(admin)/admin/actions.ts` —
  `getAdminDashboardData` counts and sums; `src/app/(admin)/admin/activity.ts` —
  activity feed merge
- `src/app/(admin)/admin/requests/RequestsManager.tsx` and
  `RequestRecordActions.tsx` — queues, filters, next-step map;
  `src/app/(admin)/admin/requests/actions.ts` — `getAllRequests` views
  (all / review / history), `updateRequestStatus`, `rejectRequest`,
  `getAdminRequestRecord`
- `src/app/(admin)/admin/payments/actions.ts` — mark paid, mark refunded;
  `src/lib/payment-rules.ts` — `canCompleteRequest`, `canRejectRequest`,
  `canRefund`, `canTransitionToPaid`
- `src/app/(admin)/admin/appointments/actions.ts` —
  `updateAppointmentStatus` pickup transitions, `getAppointmentDates`,
  `setAppointmentDate`; `src/app/(admin)/admin/availability/AvailabilityManager.tsx`
- `src/app/(admin)/admin/document-types/actions.ts` — catalog CRUD and
  active toggle
- `src/app/(admin)/admin/lookup/actions.ts` — `searchAdminWorkspace`

## Observations and deliberate exclusions

- **Catalog actions have no per-action guard.** Every function in
  `document-types/actions.ts` runs without calling `requireAdmin`; access
  control relies entirely on the admin layout guard that renders the page.
  Every other admin action file repeats `requireAdmin` itself. Worth fixing
  for consistency, harmless today only because the page cannot render
  without it.
- There is **no admin notification bell, announcement, or email**: the
  inbox is the admin channel, and needs-attention items only appear while
  their count is above zero.
- **No bulk actions** on requests, payments, or pickups — every transition
  is per-record, with its own guard check and audit event.
- **No export or reporting**: no CSV/PDF, no monthly
  summaries; the collapsed status breakdown is the only aggregate view.
- **No slot capacity**: staff can open a date without limit, and students
  can overbook a slot; the busy flag at 15+ is informational only.
- Refunds are **manual in Xendit**; the app only records `Refunded` and
  runs its cascades.
- Account management (`/admin/accounts`, `/superadmin/accounts`, student
  account pages) is out of scope here; it follows the role/permission
  rules in `src/lib/account-authorization.ts`, not this queue flow.
