# OneClickCredentials — Payment Flow

Scope: the life of one `Payment` row — created only at explicit confirmation
(never for a browser draft), paid by cash or Xendit checkout, failed or
verified, marked paid or refunded by an
admin, or cancelled when its request ends unpaid. Request and pickup states
are in [`request-lifecycle.md`](request-lifecycle.md) and
[`student-journey.md`](student-journey.md).

```mermaid
flowchart TD
    subgraph Student["Student"]
        dChoice{"Student chooses"}
        cash["Cash at pickup, explicit confirmation<br/>only when checkout NONE/INACTIVE at displayed revision<br/>channel CASH, cashConfirmed locks edits permanently<br/>even after switching online<br/>Failed resets to Pending<br/>METHOD_SELECTED event"]
    end

    subgraph System["OneClickCredentials"]
        start(["Confirmed request creates its Payment<br/>status Pending, chosen channel recorded<br/>cashConfirmed only for explicit CASH<br/>CREATED event<br/>browser drafts have no Payment row"])
        dReq{"Payable right now?<br/>payment Pending or Failed, and request not<br/>Rejected, Cancelled, or Completed"}
        blocked(["No longer payable<br/>checkout and cash switch refused"])
        dChan{"Channel within limit?<br/>GCash PHP 100,000, Maya PHP 100,000, QR Ph PHP 50,000"}
        startcox["Reserve attempt in the confirmation transaction,<br/>then launch outside it<br/>ACTIVE/STARTING on same channel resumed<br/>provider xendit written, method Online<br/>CHECKOUT_STARTED event"]
        recovery["Recovery by attempt state<br/>ACTIVE/STARTING: resume or explicit end<br/>UNKNOWN: refresh only, locked<br/>explicit end reconciles to INACTIVE, then edits,<br/>method changes and cancellation unlock"]
        webhook["Webhook received<br/>callback token verified timing-safe<br/>unknown sessions acked and ignored"]
        returnpage["Return page fallback<br/>student lands on success page<br/>session re-read server-side"]
        dAmt{"Amount valid?<br/>currency PHP, received equals payment amount"}
        mismatch["Amount mismatch recorded<br/>failureReason set on the payment<br/>status unchanged, AMOUNT_MISMATCH event<br/>student sees payment under review"]
        confirmPaid["confirmPaymentPaid<br/>Pending or Failed becomes Paid<br/>paidAt set, PAID event<br/>notification + email to student"]
        confirmFailed["confirmPaymentFailed<br/>Pending only, never for CASH payments<br/>status Failed, failureReason kept<br/>FAILED event, notification + email"]
        paidNode["Paid"]
        cancelPay(["Cancelled<br/>CANCELLED event names the actor<br/>student cancel or admin rejection"])
        cascades["Refund cascades<br/>request becomes Cancelled unless already terminal<br/>Scheduled pickup becomes Cancelled and is unlinked"]
    end

    subgraph XenditLane["Xendit"]
        checkout["Hosted checkout<br/>GCash, Maya, or QR Ph<br/>session expires after 24 hours"]
        xOut{"Checkout outcome?"}
    end

    subgraph Admin["Registrar (admin)"]
        markPaid["Admin marks paid, cash collected<br/>Pending or Failed only<br/>method Cash, manual entry flagged"]
        dRefund{"Admin refunds this Paid payment?"}
        refund["Admin marks Refunded<br/>refund finished manually inside Xendit<br/>no gateway refund call<br/>REFUNDED event, notification + email"]
    end

    start --> dReq
    dReq -- "No" --> blocked
    dReq -- "Yes" --> dChoice
    dChoice -- "Cash at pickup" --> cash
    dChoice -- "Pay online" --> dChan
    dChan -- "Over limit: refused" --> dChoice
    dChan -- "Within limit" --> startcox
    startcox --> checkout
    checkout --> xOut
    xOut -- "Completed: webhook" --> webhook
    webhook --> dAmt
    xOut -- "Completed, webhook missed: return page" --> returnpage
    returnpage --> dAmt
    xOut -- "Expired: webhook event or return page" --> confirmFailed
    xOut -- "Abandoned or cancelled by student" --> recovery
    recovery -- "ACTIVE/STARTING: resume" --> startcox
    recovery -- "INACTIVE/NONE after explicit end" --> dChoice
    dAmt -- "No" --> mismatch
    mismatch --> dChoice
    dAmt -- "Yes" --> confirmPaid
    cash -- "Staff collect cash at pickup" --> markPaid
    markPaid --> confirmPaid
    confirmFailed -- "Student retries online, or pays cash" --> dChoice
    confirmFailed -- "Cash collected instead" --> markPaid
    confirmPaid --> paidNode
    paidNode --> dRefund
    dRefund -- "No" --> paidEnd(["Paid, nothing further"])
    dRefund -- "Yes" --> refund
    refund --> cascades
    cascades --> refundedT(["Refunded"])
    cash -. "Request cancelled or rejected instead" .-> cancelPay
    confirmFailed -. "Request cancelled or rejected instead" .-> cancelPay
```

## How to read this

- **Diamonds** are server guards (`canStartCheckout`, channel limits, amount
  validation, transition rules). A refused guard changes no state.
- **Every transition writes exactly one `PaymentEvent`** — the event type is
  named in the node that causes it. Events carry actor (`Student`, `Admin`,
  `System`, `Xendit`), source, amount, from/to status, and an
  `externalEventId` that makes webhook/return-page replays idempotent
  (`createMany` with `skipDuplicates`).
- **Dotted edges** are exits owned by the request lifecycle, not by payment
  actions: cancelling or rejecting the request cancels an unpaid payment.
- The webhook and the return page are two paths into the **same** amount
  validation and the same confirm functions. Whichever lands first wins; the
  `externalEventId` namespaces (`webhook:` vs `return:`) keep them distinct
  audit rows.

### Event vocabulary

| Event | Typical source | Actor |
| --- | --- | --- |
| `CREATED` | `request_created` | student (or impersonating staff) |
| `DOCUMENTS_REVISED` | `student_flow` | Student |
| `METHOD_SELECTED` | `student_flow` | Student |
| `CHECKOUT_STARTED` / `CHECKOUT_CLAIMED` | `student_checkout` | Student |
| `CHECKOUT_UNKNOWN` / `CHECKOUT_REVIEW` / `CHECKOUT_INACTIVE` | reconciliation | System |
| `PAID` | `webhook`, `return_page`, `admin` | Xendit, System, Admin |
| `FAILED` | `webhook`, `return_page` | Xendit, System |
| `AMOUNT_MISMATCH` | `webhook`, `return_page` | Xendit, System |
| `REFUNDED` | `admin` | Admin |
| `CANCELLED` | `student_flow`, `admin` | Student, Admin |

### Details the boxes compress

- **A draft is not a payment.** No `Payment` row, attempt, reference or
  notice exists before explicit confirmation; `Paid` is reached only by a
  verified webhook/return-page amount check or an admin mark-paid.
- **Attempt state, not browser navigation, unlocks recovery.** Abandoning
  the hosted page changes nothing: `ACTIVE` offers resume or an explicit
  end, `UNKNOWN` refresh only, and only reconciled `INACTIVE`/`NONE`
  permits edits, cash switching or cancellation. `endCheckout` runs only
  from that explicit end action, never implicitly.
- **Cash can never become `Failed`.** `confirmPaymentFailed` refuses CASH
  payments outright, and is only callable from `Pending`. A `Failed` payment
  is always an expired online checkout, and it can still go `Paid` (retry,
  return-page confirmation, or admin mark-paid).
- **Conflicting evidence holds the entire payment.** `reviewRequired` blocks
  checkout, collection, cancellation, document edits, refunds and release even
  when a later attempt exists. See [recovery](../payment-recovery-verification.md).
- **Webhook acknowledgement is permissive.** Missing webhook token config
  returns 500; a bad token 401; malformed JSON 400; no session id or an
  unknown session is acked with `{received: true}` and ignored. Unrecognised
  event types are also acked and ignored.
- **Return-page states.** `paid`, `confirming` (webhook not arrived yet —
  refresh or check the tracker), `failed`, `expired`, `review` (amount
  mismatch flagged), and `other` (already `Refunded`/`Cancelled`).
- **Checkout start is not a status change.** `CHECKOUT_STARTED` records
  `toStatus: null`; the payment stays `Pending`/`Failed` until a confirmation
  path fires. Re-starting checkout on the same channel reuses the live
  payment link instead of creating a second session.
- **Marking paid is the cash path, not a correction tool.** Admin mark-paid
  only accepts `Pending`/`Failed` and forces `method: Cash` with
  `metadata.manual: true` on the event. `Paid`, `Refunded`, and `Cancelled`
  payments refuse it.
- **Refunds never call Xendit.** The admin completes the refund inside the
  Xendit dashboard and records it here. The app-side cascade runs in one
  transaction and also unlinks a `Scheduled` pickup so it disappears from the
  student's tracker.

## Source of truth

- `prisma/schema.prisma` — `Payment` (219), `PaymentEvent` (243)
- `src/lib/payment-rules.ts` — `canStartCheckout`, `PAID_FROM`,
  `FAILED_FROM`, `canRefund`, `canCancelPayment`, `validatePaymentAmount`
- `src/lib/payment-events.ts` — event/source vocabularies,
  `buildExternalEventId`, `recordPaymentEvent` (idempotent insert)
- `src/lib/payments.ts` — `confirmPaymentPaid`, `confirmPaymentFailed`,
  `recordAmountMismatch`
- `src/lib/xendit.ts` — `XENDIT_CHANNELS`, `CHANNEL_MAX_AMOUNT`,
  `SESSION_TTL_MS`, `createSession`, `getSession`, `cancelSession`,
  `verifyCallbackToken`
- `src/app/(student)/dashboard/payments/actions.ts` — `startOnlinePayment`
  (attempt check/resume); `src/app/(student)/dashboard/requests/flow-actions.ts` —
  `selectCashPayment(paymentId, revision)` (requires `NONE`/`INACTIVE`,
  `Failed` reset), `endCheckout(requestId)` (explicit end only)
- `src/lib/request-confirmation.ts` — payment creation at confirmation,
  `CREATED`/`DOCUMENTS_REVISED` events, `checkoutState`;
  `src/app/(student)/dashboard/requests/actions.ts` — student-cancel
  `CANCELLED` event at the displayed revision
- `src/app/api/xendit/webhook/route.ts` — token check, amount validation,
  completed/expired handling
- `src/app/(student)/dashboard/payments/success/page.tsx` — return-page
  fallback and view states
- `src/app/(admin)/admin/payments/actions.ts` — `adminMarkPaymentPaid`,
  `adminMarkPaymentRefunded`
- `src/app/(admin)/admin/requests/actions.ts` — rejection path that cancels
  an unpaid payment

## Deliberate exclusions

- Xendit is the only gateway. The retired PayMongo integration must not be
  rebuilt without reopening that decision.
- No automated refunds, partial refunds, or split payments: one payment row
  per request, refunded whole and recorded manually.
- No student payment-proof uploads: cash is confirmed by staff at pickup,
  not by receipt review.
- No webhooks beyond the payment-session lifecycle, and no polling job: the
  return page covers a missed webhook, and the student can refresh it.
- Amounts are whole pesos (`Int`) end to end; there is no centavo handling
  anywhere in the flow.
