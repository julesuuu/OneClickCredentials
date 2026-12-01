# Xendit Payments (replaces PayMongo)

## Overview

The app collects online payments through PayMongo Hosted Checkout. That
integration has three problems:

- It exposes a mixed channel list (cards, GCash, Maya, QR Ph) that does not
  match the student flow, which is now a deliberate four-card choice.
- The Maya identifier in the current payload (`"maya"`) is invalid; sessions
  created with it fail when the payer picks Maya, and `startOnlinePayment`
  carries a workaround that discards those sessions.
- PayMongo amounts are centavos, so the amount guard converts at the boundary
  and reports mismatches in a unit the admin never sees.

This spec replaces PayMongo with Xendit, end to end. Xendit's hosted page is
restricted to exactly one channel per checkout, so the student's choice in the
stepper is the only choice they see. Amounts stay in whole pesos.

**Goal:** a student picks GCash, Maya, QR Ph, or cash in step 2, pays through
Xendit when online, and the payment lands in the same `Payment` row with the
same status vocabulary, events, notifications, and admin tools.

## Locked decisions

| Decision | Choice |
|---|---|
| Provider | Xendit, replacing PayMongo entirely (no dual provider) |
| API | **Payment Sessions** (`POST /sessions`, `mode: "PAYMENT_LINK"`) |
| Channels | GCash, Maya, QR Ph online; cash at pickup |
| Channel restriction | One channel per session via `allowed_payment_channels` |
| Amounts | Whole pesos, matching `Payment.amount`; no centavo conversion |
| Session lifetime | 24 hours, set explicitly through `expires_at` |
| Confirmation | Webhook is the source of truth; return page is a fallback |
| Channel switching | The previous active session is cancelled before a new one is created |
| Legacy sessions | Open PayMongo sessions are expired at cutover |
| Refunds | Still manual; the app records the outcome only |

## Non-goals

- Automated refunds through the Xendit API. GCash and Maya refunds happen in
  the Xendit dashboard; QR Ph refunds happen by bank transfer because Xendit
  does not expose a refund API for that channel.
- Xendit Components / embedded checkout. Hosted Payment Link only.
- Saved payment methods, subscriptions, or recurring billing.
- Partial payments, installments, or more than one payment per request.
- Multi-currency. `PHP` only.
- Migrating historical PayMongo ids to Xendit. They stay readable.

## Why Payment Sessions, not Invoice

Xendit's migration guide marks `/v2/invoices` (the legacy "Payment Link") as
legacy: limited to an older channel set, and no failed-attempt visibility. New
integrations are directed to `POST /sessions` with `mode: "PAYMENT_LINK"`, which
is the same hosted-page experience behind a current API.

The decisive field is `allowed_payment_channels`. It takes channel codes and
limits the hosted page to those channels. Legacy Invoice needed
`available_ewallets` plus `available_qr_codes` plus `should_exclude_credit_card`
to approximate the same thing, and that combination is what produced the
current card-leakage problem.

## Channels

Channel codes come from Xendit's channel table.

| Card | `channel` | `allowed_payment_channels` | Min | Max | Refund API |
|---|---|---|---|---|---|
| GCash | `GCASH` | `["GCASH"]` | ₱1 | ₱100,000 | Yes |
| Maya | `PAYMAYA` | `["PAYMAYA"]` | ₱1 | ₱100,000 | Yes |
| QR Ph | `QRPH` | `["QRPH"]` | ₱1 | ₱50,000 | **No** |
| Cash | `CASH` | no session | — | — | n/a |

Current document fees never approach the ₱50,000 QR Ph ceiling, but the limit
is enforced anyway: if `payment.amount > 50_000`, a QR Ph request is rejected
server-side and the UI hides the card.

The cash card creates no Xendit object. It records the choice and unlocks step
3, exactly as the flow spec describes.

## Data model

`Payment` changes:

```prisma
model Payment {
  // existing
  method            String  @default("Cash")
  referenceNumber   String?
  amount            Int
  status            String  @default("Pending")
  paymentMethodType String?
  paidAt            DateTime?
  failureReason     String?

  // renamed
  providerCheckoutId String? @unique   // Xendit payment_session_id (ps-...)
  providerPaymentId  String? @unique   // Xendit payment_id (py-...)

  // new
  provider           String?           // "xendit" | "paymongo"
  channel            String?           // GCASH | PAYMAYA | QRPH | CASH
}
```

Removed: `checkoutSessionId` (renamed), `paymongoPaymentId` (renamed),
`paymentIntentId` (no equivalent; Xendit's session carries `payment_request_id`
and `payment_id`, and only the latter is worth storing).

Notes:

- `provider` has **no default**. A brand-new payment has no gateway yet; cash
  payments never get one. Setting a default would mislabel legacy rows during
  the migration.
- `channel` is the single source of truth for what the student picked. It
  drives the stepper's resume state, the receipt label, and the payment-step
  gate (`Pending` + `channel = "CASH"`). The `METHOD_SELECTED` event stays as
  an audit trail, not as a gate.
- `providerPaymentId` is `data.payment_id` from the completion webhook. It can
  be null if Xendit omits it; the session id is the durable key.
- `paymentMethodType` records what settled. Because a session allows exactly
  one channel, it is set from `payment.channel`, so the receipt can say
  "GCash" without a second API call.
- `amount` remains `Int` pesos. Xendit's `amount` is also pesos, so no
  conversion happens anywhere.

## Payment lifecycle

```
Request created ──► Payment(Pending, channel = null)
                         │
        ├── online channel (GCASH | PAYMAYA | QRPH)
        │      └── Xendit session for that one channel
        │             ├── payment_session.completed ──► Payment(Paid)
        │             └── payment_session.expired   ──► Payment(Failed)
        │
        └── cash
               └── channel = CASH ──► step 3 unlocks, payment stays Pending
```

Rules:

1. A new payment has `channel = null`, so step 2 is incomplete until the student
   picks a channel. This replaces the old "method defaults to Cash" trap.
2. Choosing cash sets `channel = "CASH"`, `method = "Cash"`, and clears
   `failureReason`. A `Failed` payment returns to `Pending`. Any active Xendit
   session for that payment is cancelled first.
3. Choosing an online channel sets `method = "Online"` and creates a session.
   Switching channels cancels the previous active session before creating the
   new one, so an old link cannot be paid after the student changed their mind.
4. The payment step is complete when `status = "Paid"`, or when
   `status = "Pending"` and `channel = "CASH"`. `Failed` is never complete, but
   the student can retry or switch to cash.
5. `Paid` is terminal except for an admin `Refunded`. `Cancelled` and `Refunded`
   are never revived by a late webhook.
6. Every transition stays idempotent through the conditional update in
   `confirmPaymentPaid` / `confirmPaymentFailed` and the unique
   `PaymentEvent.externalEventId`.
7. A session that is `ACTIVE` is reused only when the stored `channel` matches
   the requested channel. Otherwise it is cancelled and replaced.

## Server surface

### Files

| File | Action |
|---|---|
| `src/lib/xendit.ts` | Create — typed client, channel table, callback-token check |
| `src/lib/xendit.test.ts` | Create — payload, auth, token, amount tests |
| `src/lib/paymongo.ts` | **Delete** |
| `src/lib/paymongo.test.ts` | **Delete** |
| `src/app/api/xendit/webhook/route.ts` | Create |
| `src/app/api/paymongo/webhook/route.ts` | **Delete** |
| `src/app/(student)/dashboard/payments/actions.ts` | Modify — `startOnlinePayment(paymentId, channel)` |
| `src/app/(student)/dashboard/payments/success/page.tsx` | Modify — `getSession` |
| `src/lib/payments.ts` | Modify — renamed provider fields, peso mismatch |
| `src/lib/payment-rules.ts` | Modify — peso amount validation |
| `src/lib/payment-events.ts` | Modify — `Xendit` actor, `xendit` namespace |
| `prisma/schema.prisma` | Modify — renames, `provider`, `channel` |
| `.env.example` | Modify — swap `PAYMONGO_*` for `XENDIT_*` |

The stepper itself (`flow-actions.ts`, `PaymentStep.tsx`) is built by the flow
spec. Its contract with this spec is narrow: call
`startOnlinePayment(paymentId, channel)` for online cards, and cancel the active
session inside `selectCashPayment`.

### `src/lib/xendit.ts`

A `fetch` wrapper, no SDK. Base URL `https://api.xendit.co`.

```ts
function authHeader(): string {
  const key = process.env.XENDIT_SECRET_KEY;
  if (!key) throw new Error("XENDIT_SECRET_KEY is not configured");
  return `Basic ${Buffer.from(`${key}:`).toString("base64")}`;
}
```

Exports:

| Export | Behavior |
|---|---|
| `XENDIT_CHANNELS` | `["GCASH", "PAYMAYA", "QRPH"] as const` |
| `CHANNEL_LABELS` | `GCASH → "GCash"`, `PAYMAYA → "Maya"`, `QRPH → "QR Ph"` |
| `CHANNEL_MAX_AMOUNT` | `GCASH → 100_000`, `PAYMAYA → 100_000`, `QRPH → 50_000` |
| `isXenditChannel(value)` | Type guard used by the action |
| `createSession(input)` | `POST /sessions`; returns a `XenditSession` |
| `getSession(sessionId)` | `GET /sessions/{id}` |
| `cancelSession(sessionId)` | `POST /sessions/{id}/cancel`; ignores `422 INVALID_SESSION_STATUS` |
| `verifyCallbackToken(header)` | Timing-safe compare against `XENDIT_WEBHOOK_TOKEN` |

`createSession` input:

```ts
{
  paymentId: string;
  amount: number;          // pesos
  channel: XenditChannel;
  description: string;
  successUrl: string;
  cancelUrl: string;
}
```

Request body:

```ts
{
  reference_id: paymentId,                 // max 64 chars; cuid is ~25
  session_type: "PAY",
  mode: "PAYMENT_LINK",
  amount,                                  // pesos, not centavos
  currency: "PHP",
  country: "PH",
  allowed_payment_channels: [channel],
  expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  description,
  success_return_url: successUrl,
  cancel_return_url: cancelUrl,
  metadata: { paymentId },
}
```

The `customer` object is deliberately omitted. It is required only for
`SAVE`, `SUBSCRIPTION`, or saved payment methods; for a plain `PAY` session
Xendit's hosted page collects whatever the channel needs. This also avoids the
`individual_detail.given_names` rule, which rejects non-alphanumeric
characters and would 400 on names like "Ma. Cristina" or "José". If sandbox
rejects a session without `customer`, the fallback is a sanitized given name
derived from the email local-part.

Response fields used:

```ts
{
  payment_session_id: string;   // ps-...
  status: "ACTIVE" | "COMPLETED" | "EXPIRED" | "CANCELED";
  payment_link_url: string | null;
  amount: number;
  currency: string;
  reference_id: string;
  payment_id: string | null;
}
```

Error handling: parse `{ error_code, message }` and throw `Error(message)`,
falling back to `Xendit request failed with status <code>`. Callers log the
payment id and surface a toast; the payment row is left untouched.

`cancelSession` treats `422 INVALID_SESSION_STATUS` as success — the session
was already completed or expired, which is exactly what we wanted.

`verifyCallbackToken`:

```ts
const expected = process.env.XENDIT_WEBHOOK_TOKEN;
if (!expected || !header) return false;
const a = Buffer.from(header);
const b = Buffer.from(expected);
return a.length === b.length && timingSafeEqual(a, b);
```

Xendit signs with a shared token in the `x-callback-token` header, not an HMAC
over the body, so there is no raw-body requirement.

### `startOnlinePayment(paymentId, channel)`

1. `requireStudent`.
2. Load the payment with its request and document type.
3. Reject when `payment.documentRequest.userId !== session.user.id`.
4. Reject when `!canStartCheckout(payment.status, request.status)`.
5. Reject when `!isXenditChannel(channel)`.
6. Reject QR Ph when `payment.amount > CHANNEL_MAX_AMOUNT.QRPH`.
7. If `providerCheckoutId` exists and `provider === "xendit"`:
   - `getSession(providerCheckoutId)`.
   - `ACTIVE` with `payment.channel === channel` and a non-null
     `payment_link_url` → return that URL.
   - `ACTIVE` otherwise → `cancelSession(...)` and continue.
   - `COMPLETED` → return the success URL; the success page validates the
     amount and confirms the payment, so the logic lives in one place.
   - `EXPIRED` / `CANCELED` → continue.
   - Any error → log and continue; never block a retry on a read failure.
8. `createSession(...)`.
9. In one transaction: set `provider = "xendit"`, `channel`,
   `providerCheckoutId`, `referenceNumber = payment.id`, `method = "Online"`,
   `failureReason = null`; write a `CHECKOUT_STARTED` event with
   `metadata: { channel, sessionId }` and `source: "student_checkout"`.
10. Return `{ checkoutUrl }`.

The client calls `window.location.assign(checkoutUrl)`.

### `selectCashPayment` (flow action, modified)

Add one step before the transaction: if `providerCheckoutId` exists and
`provider === "xendit"`, call `cancelSession(providerCheckoutId)` and ignore
failures. This closes the window where a student switches to cash but an
abandoned online session stays payable.

The rest is unchanged from the flow spec, plus `channel: "CASH"` in the update.

### Webhook — `POST /api/xendit/webhook`

1. Read `x-callback-token`. If `verifyCallbackToken` returns false, respond
   `401`. If `XENDIT_WEBHOOK_TOKEN` is missing, log and respond `500`; never
   process an unverified event.
2. Parse JSON. Shape:

   ```ts
   {
     event: "payment_session.completed" | "payment_session.expired";
     business_id: string;
     created: string;
     data: {
       payment_session_id: string;
       status: string;
       amount: number;
       currency: string;
       payment_id?: string | null;
       reference_id: string;
     };
   }
   ```

3. Resolve the payment by `providerCheckoutId = data.payment_session_id`.
   Unknown session → log and return `200` (Xendit stops retrying).
4. `payment_session.completed`:
   - `validatePaymentAmount({ paymentAmount: payment.amount,
     paidAmount: data.amount, currency: data.currency })`.
   - Invalid → `recordAmountMismatch`, return `200`. The payment stays
     `Pending` with `failureReason` set for admin review.
   - Valid → `confirmPaymentPaid(payment.id, { providerPaymentId:
     data.payment_id, paymentMethodType: payment.channel }, { actor: { type:
     "Xendit" }, source: "webhook", externalEventId:
     buildExternalEventId("xendit", data.payment_session_id, "paid"),
     message: "Payment confirmed.", metadata: { sessionId, paymentId } })`.
5. `payment_session.expired`:
   - `confirmPaymentFailed(payment.id, "Checkout session expired", { actor:
     { type: "Xendit" }, source: "webhook", externalEventId:
     buildExternalEventId("xendit", data.payment_session_id, "expired"),
     message: "Checkout session expired.", metadata: { sessionId } })`.
   - `confirmPaymentFailed` no-ops when `payment.channel === "CASH"`, so a late
     expiry after switching to cash is harmless. This guard is added by the
     implementation.
6. Unknown events return `200`.
7. Any thrown error returns `500` so Xendit retries.

Idempotency comes from the unique `externalEventId` plus the conditional
status update. Replays are harmless, and a webhook/return-page race cannot
double-credit.

### Return page — `/dashboard/payments/success?paymentId=…`

Unchanged shape, new data source:

1. `requireStudent`; missing `paymentId` redirects to `/dashboard/payments`.
2. Load the payment and verify ownership.
3. `Paid` / `Refunded` / `Cancelled` render immediately.
4. Otherwise, when `providerCheckoutId` exists, call `getSession`:
   - `COMPLETED` → validate the amount, then `confirmPaymentPaid` with
     `paymentMethodType = payment.channel`. Render "paid" only if the
     transition happened; otherwise re-read and render the current state.
   - `EXPIRED` → `confirmPaymentFailed`; render "Checkout expired".
   - `ACTIVE` / `CANCELED` → render "We're confirming your payment" with a
     refresh link.
5. Retrieval failure → render the confirming state and log. The webhook still
   settles the payment.

`?canceled=1` is no longer used; the session's `cancel_return_url` points back
to the stepper instead.

### `payment-rules.ts`

`validatePaymentAmount` keeps its shape but drops the `× 100`:

```ts
if (!Number.isInteger(paymentAmount) || paymentAmount <= 0) → invalid
if (currency !== "PHP") → invalid
if (paidAmount !== paymentAmount) → `Amount mismatch: expected ₱X (PHP), received ₱Y PHP`
```

`recordAmountMismatch` input fields become `expectedAmount` / `receivedAmount`,
and the stored reason uses the same peso wording.

### `payment-events.ts`

- `PaymentActorType` gains `"Xendit"`, drops `"PayMongo"`.
- `ExternalEventNamespace` gains `"xendit"` and `"method"`.
- The `buildExternalEventId` suffix union gains `"expired"` and `"cash"`.
- `PAYMENT_EVENT_TYPES` gains `"METHOD_SELECTED"`.
- `PAYMENT_EVENT_SOURCES` gains `"student_flow"`.

### Admin surfaces

No behavioural change. `adminMarkPaymentPaid` keeps delegating to
`confirmPaymentPaid` with `method: "Cash"` and no provider ids.
`adminMarkPaymentRefunded` still records the refund and its event; the actual
money movement happens in the Xendit dashboard (GCash, Maya) or by bank
transfer (QR Ph). The refund dialog copy is updated to say so and to name the
channel.

The admin payment detail dialog replaces the "PayMongo ids" block with
"Provider / Channel / Session / Payment id".

## UI

### Step 2 — four channel cards

Step 2 is a 2×2 grid of bordered cards, each with an icon and label, a selected
state, and one primary button below — the same shape as the NBI screen.

| Card | Icon | Primary button |
|---|---|---|
| GCash | `Smartphone` | Continue to GCash |
| Maya | `Wallet` | Continue to Maya |
| QR Ph | `QrCode` | Show QR code |
| Cash at pickup | `Banknote` | Pay in cash at pickup |

- Cards are buttons with `aria-pressed`; the selected card is highlighted and
  the primary button is disabled until a card is selected.
- Icons are lucide with brand-tinted accents; no logo files are added. Swapping
  in official assets later is a component-local change.
- The QR Ph card is hidden when `payment.amount > 50_000`.
- The selected card on load is `payment.channel` when set and not terminal, so
  a resumed session shows the same choice.
- The primary button calls `startOnlinePayment(payment.id, channel)` and
  redirects, or `selectCashPayment(payment.id)` and advances to step 3.
- While redirecting, the button shows a spinner and the cards are disabled.
- A failed session renders `failureReason` above the grid and keeps all cards
  usable.
- Backing out of the hosted page returns to step 2 with the same card selected
  and no error state.
- A small line under the grid states that online payments are processed by
  Xendit and that cash is paid at the cashier on pickup.

## Migration

The rename and the data fixes ship in one migration so no deploy window leaves
the app reading a column that no longer exists.

### Before deploying

Expire every open PayMongo checkout session while the old keys still exist.
Otherwise a student holding an old link can pay after cutover, and the deleted
webhook means the app never learns about it.

```ts
// scripts/expire-paymongo-sessions.ts (run once, then delete)
// GET /v2/checkout_sessions?status=active, then POST /{id}/expire
```

This is a required step, not an optional one. If PayMongo access is already
gone, accept the risk and reconcile manually from the PayMongo dashboard.

### Migration SQL

Generate with `npx prisma migrate dev --create-only --name xendit_payments`,
then append the backfill to the generated `migration.sql`:

```sql
-- 1. Renames and new columns are generated by Prisma.
ALTER TABLE "payment" RENAME COLUMN "checkoutSessionId" TO "providerCheckoutId";
ALTER TABLE "payment" RENAME COLUMN "paymongoPaymentId" TO "providerPaymentId";
ALTER TABLE "payment" DROP COLUMN "paymentIntentId";
ALTER TABLE "payment" ADD COLUMN "provider" TEXT;
ALTER TABLE "payment" ADD COLUMN "channel" TEXT;

-- 2. Label existing rows by what their id looks like.
UPDATE "payment" SET "provider" = 'paymongo'
WHERE "providerCheckoutId" LIKE 'cs\_%' ESCAPE '\';

-- 3. Close sessions that can no longer be completed.
UPDATE "payment"
SET "status" = 'Failed',
    "failureReason" = 'Payment provider changed — please try again'
WHERE "status" = 'Pending'
  AND "providerCheckoutId" IS NOT NULL;

-- 4. Cash rows keep a null channel; they predate the picker.
UPDATE "payment" SET "channel" = 'CASH'
WHERE "method" = 'Cash' AND "providerCheckoutId" IS NULL;
```

Step 4 is cosmetic but makes the stepper resume correctly for old cash
payments.

### Deploy order

1. Run the expire script.
2. Apply the migration (`prisma migrate deploy`).
3. Deploy the code with `XENDIT_SECRET_KEY` and `XENDIT_WEBHOOK_TOKEN` set.
4. Register `https://<host>/api/xendit/webhook` for
   `payment_session.completed` and `payment_session.expired`.
5. Remove `PAYMONGO_*` from the hosting environment and `.env.example`.

## Environment

```bash
XENDIT_SECRET_KEY=xnd_development_...
XENDIT_WEBHOOK_TOKEN=...
NEXT_PUBLIC_BASE_URL=http://localhost:3000
```

- Sandbox keys are prefixed `xnd_development_`, live keys
  `xnd_production_`. The key is server-only and never prefixed
  `NEXT_PUBLIC_`.
- The webhook token comes from Dashboard → Settings → Developers → Callbacks.
  Test and live environments have separate tokens.
- `NEXT_PUBLIC_BASE_URL` must be HTTPS for Xendit to accept the return URLs in
  production; use a tunnel during local testing.

### Dashboard setup

1. **API key** — Settings → Developers → API Keys → *Generate Secret Key* with
   `Write` on Money-in, nothing else. `/sessions` needs no other permission.
2. **Webhook endpoint** — Settings → Developers → Webhooks, add
   `https://<base-url>/api/xendit/webhook`, then subscribe **Payment Session –
   Completed** and **Payment Session – Expired** and click *Test & Save*.
   Without both topics, payments succeed on Xendit but stay `Pending` here
   forever.
3. **Callback token** — copy it from the same page into `XENDIT_WEBHOOK_TOKEN`.
   Test and live environments have different tokens.
4. **Channels** — test mode exposes every channel by default. Live mode needs
   GCash, Maya, and QR Ph activated under Dashboard → Payment Channels after
   account verification, or session creation fails in production.

## Testing

### Unit (`npm test`)

- `createSession` sends `amount` in pesos, `session_type: "PAY"`,
  `mode: "PAYMENT_LINK"`, and `allowed_payment_channels: [channel]`.
- Basic auth header encodes `KEY:`.
- An unknown channel is rejected before any request is made.
- `cancelSession` swallows `422 INVALID_SESSION_STATUS` and rethrows others.
- `verifyCallbackToken` accepts the exact token and rejects a wrong, missing,
  or differently-sized token.
- `validatePaymentAmount` accepts `₱500 / 500 PHP`, rejects `50000` (the same
  amount expressed in centavos), non-PHP currency, and non-integer amounts.
- Webhook replay with the same `externalEventId` does not double-transition.

### Sandbox

1. **GCash** — the hosted page shows only GCash; complete the payment; the
   payment becomes `Paid`, `channel = "GCASH"`, `providerPaymentId` is set, and
   the receipt says GCash.
2. **Maya** — same, with `channel = "PAYMAYA"`.
3. **QR Ph** — a QR renders; pay it with a sandbox bank/e-wallet app; confirm
   `Paid` and `channel = "QRPH"`.
4. **Cash** — selecting cash unlocks step 3 without a Xendit object.
5. **Channel switch** — start GCash, go back, pick Maya; the old GCash link
   must be invalid and the new page must show only Maya.
6. **Switch to cash** — start a session, then choose cash; the old link must be
   invalid and the payment must stay `Pending` / `CASH`.
7. **Expiry** — create a session with a near-future `expires_at` in a scratch
   call; confirm `payment_session.expired` moves the payment to `Failed` and
   that a retry creates a fresh session.
8. **Return fallback** — unregister the webhook, pay, return; the success page
   must still mark the payment paid.
9. **Replay** — re-send the completion callback from the Xendit dashboard;
   confirm no duplicate event or notification.
10. **Bad token** — POST with a wrong `x-callback-token`; expect `401` and no
    status change.
11. **Amount mismatch** — send a callback with a different amount; expect the
    payment to stay `Pending` with a peso mismatch reason.
12. **QR Ph ceiling** — a payment above ₱50,000 must hide QR Ph in the UI and
    throw if requested directly.
13. **Regression** — cash admin mark-paid, refund recording, appointment
    booking, and the payment event history all still work.

### Commands

`npm run lint`, `npm test`, `npm run build`.

## Risks and open items

- **Channel restriction must be verified first.** Everything depends on
  `allowed_payment_channels` actually hiding the other channels. If the hosted
  page ignores a single-entry list, the fallback is to show all three channels
  on Xendit's page and remove our picker — worse UX, but honest. Test this
  before building the rest of step 2.
- **Session without `customer`.** If Xendit rejects a `PAY` session with no
  `customer`, add a sanitized `given_names` from the email local-part. Do not
  pass the raw name; the field rejects punctuation and accents.
- **QR Ph refunds are manual.** Xendit exposes no refund API for QR Ph. The
  admin action still records the refund, but the money must be returned by
  bank transfer. This is documented in the refund dialog.
- **24-hour sessions.** Xendit's default is 30 minutes and their guidance is to
  keep sessions short. Verified in sandbox on 2026-12-01: `expires_at` 24 hours
  out is accepted and the session returns `ACTIVE`. Keep 24 hours.
  `payment_session.expired` moves the payment to `Failed` and sends a "Payment
  Failed" notification plus email, so a 60-minute TTL would turn ordinary
  checkout abandonment into false failures.
- **Orphaned sessions.** If a cancel call fails and the student then pays the
  old link, the completion webhook carries a session id no longer stored on the
  payment. It is logged and ignored, but the money is real. Because
  `reference_id = payment.id`, an admin can find it in the Xendit dashboard and
  reconcile it. The cancel-on-switch path makes this rare.
- **Two-tab race.** Two simultaneous `startOnlinePayment` calls can each create
  a session; the later write wins and the other stays active. Same recovery as
  above. Not worth locking for.
- **Peso decimals.** Amounts are whole pesos today. If centavo pricing appears,
  `amount` must become a decimal-safe type and every comparison must switch to
  string/BigDecimal arithmetic.
- **Live activation.** Sandbox keys work immediately; live keys require Xendit
  KYC and channel activation. GCash and Maya are commonly enabled by default;
  QR Ph may need a separate request.
- **Legacy history.** Old PayMongo ids stay readable through `provider` and
  `providerPaymentId`; nothing rewrites them.
- **Deleting the PayMongo webhook** before expiring old sessions is the one
  irreversible ordering mistake. The migration section puts the expire step
  first for that reason.

## File summary

**Create**

- `src/lib/xendit.ts`
- `src/lib/xendit.test.ts`
- `src/app/api/xendit/webhook/route.ts`

**Modify**

- `prisma/schema.prisma`
- `src/lib/payments.ts`
- `src/lib/payments.test.ts`
- `src/lib/payment-rules.ts`
- `src/lib/payment-rules.test.ts`
- `src/lib/payment-events.ts`
- `src/lib/payment-events.test.ts`
- `src/app/(student)/dashboard/payments/actions.ts`
- `src/app/(student)/dashboard/payments/success/page.tsx`
- `src/app/(admin)/admin/payments/PaymentDetailDialog.tsx`
- `.env.example`

**Delete**

- `src/lib/paymongo.ts`
- `src/lib/paymongo.test.ts`
- `src/app/api/paymongo/webhook/route.ts`
- `src/app/api/paymongo/` (empty directories)
