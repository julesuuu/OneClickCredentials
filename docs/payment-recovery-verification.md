# Payment recovery verification

## Offline reliability audit · 1 January 2027

Synthetic provider responses reproduced three defects, now covered by tests:

- A payment ID first supplied after a verified session had settled was
  discarded. It is now retained for the same payment; if another payment owns
  it, the checkout is held for finance review instead of reported as paid.
- Re-checking an unclaimed creation timeout rewrote the attempt and restarted
  the registrar's one-minute recovery wait. Rechecks now leave it unchanged.
- **Resume checkout** from a stale tab could reserve a replacement after the
  shown session expired, and **End checkout** could act on a replacement.
  Both actions now target only the attempt the student saw. Ending a
  reservation that was never claimed happens locally, without contacting
  Xendit; if launch wins that race, the attempt stays `UNKNOWN` for review.

Delay, redelivery and return-page refresh still settle once with one paid
event, notice and email. Expiry followed by a late settlement, and an amount
mismatch, stay on hold without a paid notice. Failure guidance now tells
students who were charged or are unsure to contact the registrar before
paying again, and payment logs record only a status or error code.

All 1,229 offline tests, lint, TypeScript and an isolated production build
passed. This does not verify a real wallet decline or delayed settlement in
Xendit Test Mode, and the PostgreSQL suite was not run against any hosted
database. Rehearse both on isolated targets before live use.

## Conflicting results and checkout timeouts

Open **Payments → Checkout exceptions**. Check the request reference, amount,
currency, every checkout attempt and provider payment against Xendit and the
cash journal. A prior cash choice locks document edits; it does not prove receipt.

- **Creation timeout:** after one minute, refresh and check the exact attempt
  in Xendit. Only use **Allow payment retry** when no session or payment exists
  and the option is available. A bound session or recorded conflict requires
  investigation. A retry records the verified operator.
- **Payment needs staff review:** stop collection, release and refunds. A previous
  attempt may have completed. A replacement link already sent to the student may
  still be live at Xendit. Ask the student to stop and have finance verify and
  close outstanding sessions at the provider. Do not retry to test the outcome.
  Preserve every attempt, original payment event and receipt.
- **Resolution:** the registrar cannot override this hold. Finance must reconcile
  every charge or reversal, record the provider references, amount, currency,
  outcome, approver and time in a restricted case, and separately authorize any
  correction. Operations must lock the request then payment, recheck all attempts
  and evidence, and record the case reference and operator as a payment event
  in the same transaction as any approved correction. Never clear the hold alone
  or reclassify a provider settlement as cash. Verify one retained settlement and
  receipt, the student view and the exception queue. If any doubt remains, keep
  the hold. Rehearse the case-specific correction with finance before live use.

## Android GCash rehearsal · 30 December 2026

On `oneclickapp.online` (`d565745`), the tester confirmed the demo database,
synthetic account and Xendit Test Mode before checkout. These are operator
confirmations; the masked deployment settings were not independently verified.

1. The tester simulated one successful GCash payment. The hosted checkout
   showed the expected PHP amount and returned automatically to **Payment
   confirmed**. The document, amount and pickup button fit the phone without
   clipping or horizontal scrolling.
2. After refreshing, the student saw **Paid**, one payment notice and no
   duplicate transaction or option to pay again. The tester saw one successful
   payment in Xendit and webhook delivery marked **Completed**.
3. The pickup persisted after refresh with one booking notice. The registrar
   confirmed the matching reference, document, amount, GCash payment and slot.
4. After Processing and Ready, the registrar scanned the claim stub and
   completed the matching booking without collecting cash. The student saw
   the request and appointment marked **Completed**, no claim stub and one
   completion notice. No duplicate charge or transaction was visible.

This was a single sandbox walkthrough. Live payments remain on hold.

## Hosted retest · 31 December 2026 · `f68a71c`

On `oneclickapp.online` (`f68a71c`), the student created one synthetic ₱150
request and completed one GCash payment on Xendit's staging checkout (test
mode); the tester operated the simulator. The return showed **Payment
confirmed** at the expected amount, with exactly one payment notice.
Reloading the return page left one notice and offered no option to pay again.

The registrar's payment history showed **Paid**, Online • GCASH, ₱150, and
exactly one **Payment paid** event, with no amount-mismatch, review, failure
or cancellation entries. After a January 13 PM booking, the registrar
processed, marked ready and completed a simulated release. The student saw
the request Completed, Paid ₱150 and the pickup Completed, with one notice
per step.

The simulator settles immediately, so delayed settlement was not forced in
the hosted run. The disposable PostgreSQL suite at the same revision covers
settlement after a busy-pool timeout and redelivery, late success after
expiry held for review, and simultaneous webhook and return confirmation
(54 tests). No declined payment was tested; the hosted simulator offered
only the success action.

## Previous verification · 27 December 2026

**A3: deployed callback, return and automatic redelivery verified.**
See the [release checklist](superpowers/plans/2026-12-27-system-readiness.md).

## Sandbox follow-up · 27 December 2026 · `bbb83bc`

Three PHP 100 GCash test payments completed in Xendit's hosted simulator.
The authenticated checkout and browser return ran locally over HTTPS.
Xendit sent callbacks to the existing Vercel production route. No provider
settings changed. All identities and requests were synthetic.

| Check | Result |
| --- | --- |
| Invalid URL | Xendit rejected a localhost return URL with `400 INVALID_URL`. The app held the attempt as `UNKNOWN` and refused another checkout. Use HTTPS and check provider state before releasing a held attempt. |
| Interrupted local settlement | Reopening the active checkout returned the same link. A deferred database error at commit left the return page confirming, the payment pending and no paid notice or event. An invalid token returned 401 and an authenticated replay returned 500 during the failure. After removing the fault, concurrent replays returned 200 with one paid event and one notice. The refreshed page showed ₱100 and the student could see the notice. |
| Cancellation | An early completion callback for an active session returned 503. After Xendit canceled it, two cancellation callbacks returned 200. The attempt became inactive and the request remained unpaid. |
| Deployed recovery | At 07:55 UTC Vercel recorded a transaction-start timeout on the webhook route. The second payment remained pending. Manual replay to the deployed endpoint returned 200 and settled it. The cause of the timeout is unknown. |
| Automatic delivery | A third sandbox checkout settled through the deployed webhook without manual replay. Reopening checkout after payment led to the status page. |
| Expiry and late completion | The [database suite](database-tests.md) simulates expiry twice, reserves a replacement, then delivers late success twice. One failure notice and one review event persisted. The replacement remained pending. This did not exercise a real 24-hour expiry. |

For the first checkout, the deployed handler logged an unknown session:
only the local database had the attempt. For the next two, a temporary
matching attempt was present in Development before payment. The local
return and deployed webhook used separate databases. Both deployed
payments matched the provider session and payment identifiers, amount and
currency. Each had one Xendit-attributed paid event and one in-app notice.
The temporary database fixtures were removed. No external email was sent.

### Transaction-start timeout follow-up

Holding all four PostgreSQL connections for 2.5 seconds reproduced the
deployed error locally. Prisma's default two-second acquisition limit
expired before the pool's five-second connection limit. The incident logs
do not identify whether pool contention or another delay caused the timeout.

Xendit session reconciliation now allows five seconds to acquire a
transaction. The pool size, transaction execution timeout and retry policy
are unchanged. The [database tests](database-tests.md) cover both sides
of the limit. With 2.5 seconds of contention, the webhook settled once.
At 5.6 seconds the payment stayed pending, without events or notices.
Redelivery after capacity returned settled once. The route test checks
that a transaction-start failure returns HTTP 500 to allow redelivery.

### Deployed retest · 27 December 2026 · `b7d7d71`

One PHP 100 GCash sandbox payment then ran entirely against the production
deployment serving `oneclickapp.online` (`b7d7d71`, PR #151): a disposable
student account was created on the deployed site, a synthetic ₱100 request
and pending payment were seeded in Development, checkout was initiated from
the deployed app, and the browser returned to the deployed success page.
The page showed payment confirmed for ₱100, including after refresh.

The single `PAID` event was attributed to source `webhook` and actor
`Xendit`, so the automatic callback settled the payment before any manual
replay. Its amount, currency and provider payment, session and attempt
identifiers matched the payment row; the attempt was `COMPLETED` and
exactly one payment notice existed. Vercel recorded no runtime errors on
the webhook route and no transaction-start timeout during the test. The
synthetic account and records were removed, and the account email was
blanked before settlement so no notification email was attempted.

This was a single low-traffic test, so it shows no timeout recurred then;
it does not prove the pool was contended. The original cause remains
unconfirmed. Contention behaviour rests on the database tests above.

### Hosted rehearsal · 28–29 December 2026

On `oneclickapp.online` (`3f5e85d`), the student created a ₱100 request
through the UI and used the Xendit GCash test simulator once. Firefox
blocked the success URL during settlement. Vercel recorded a webhook POST
with HTTP 200 before any success-page request. The registrar saw the
previously unpaid request as **Paid**, with one **Payment paid** event
attributed to Xendit. No manual payment or callback replay was needed.

After removing the block, the original return URL was reopened. Vercel
logged HTTP 200 for the success route, but the browser session ended before
the confirmation text could be checked. After sign-in and simulated release,
the history still showed one paid event and the student feed contained one
payment notice. This checks in-app notices only; mailbox delivery was not
verified.

### Xendit automatic redelivery

Xendit Test Mode's Webhook Logs showed two deliveries for the
`payment_session.completed` event that hit the original timeout. Both
listed Xendit as the sender and targeted the deployed webhook:

| Time (UTC, 27 December 2026) | Response |
| --- | --- |
| 07:55:08 | HTTP 500, `Webhook handler failed` |
| 08:10:56 | HTTP 200, `{"received":true}` |

The provider retried 15 minutes 48 seconds after the failure. The earlier
manual replay had already settled the payment, so the provider history
confirms automatic redelivery after an HTTP 500 and successful
acknowledgment. The database tests above verify that redelivery can settle
a payment that is still pending.

**Before live use:** Test a declined payment with the provider. The hosted
test screen used here offered only a success action.

## Original local audit · `1195b49`

An isolated PostgreSQL 17.12 database accepted all 31 committed migrations via
`prisma migrate deploy`. `prisma migrate diff --from-config-datasource --to-schema
prisma/schema.prisma` reported no difference. This covers the empty database
part of A7 only. The app used its direct PostgreSQL adapter.

One PHP 100 GCash payment completed in the Xendit development checkout simulator.
The provider returned `COMPLETED` with a payment ID. A temporary Vitest harness
linked that session to a synthetic active attempt. The local webhook handler
and `reconcileReturn` fetched the session from Xendit. The other cases used
synthetic provider responses. All cases used real database transactions.

| Case | Observation |
| --- | --- |
| Sandbox payment with failed commit | A deferred PostgreSQL trigger aborted commit. The handler returned 500. Payment remained pending, attempt active, provider payment ID unset, with zero paid events, paid notices or email calls. After removing the trigger, two concurrent handler calls returned 200 and the return path reported paid. The persisted payment ID matched Xendit. |
| Webhook first | A subsequent return and duplicate callbacks preserved one paid transition. |
| Return first | Later callbacks and another return preserved one paid transition. |
| Concurrent delivery | Two handler calls and a return launched together agreed on paid status. |
| Unknown attempt without session ID | Rechecking retained `UNKNOWN`. A retry was refused and only one attempt existed. |
| Expiry followed by late success | Expiry allowed a new attempt. A late completion on the old attempt created one review event and left the replacement current and pending. |
| Registrar recovery | Missing confirmation and release inside 60 seconds were refused. With an aged synthetic attempt and simulated confirmation, only one of two concurrent releases succeeded. One event recorded the registrar. Two simultaneous retry reservations returned the same new attempt. |

Across the four completed fixtures, PostgreSQL contained four paid payments,
four `PAID` events and four `PAYMENT_PAID` notices. Each fixture produced one
call to the email stub. The expected rollback error was confined to the first
case. The existing targeted suite also passed 33 tests:

```sh
npm test -- recovery.test.ts checkout-attempts.test.ts xendit/webhook/route.test.ts
```

## Original audit limits and follow-up

The seven database checks used a temporary harness, separate from the 33
repeatable tests. No changes to application code or the shared development
database were required. The sandbox checkout used placeholder return URLs.
Callbacks were invoked locally with a test token. The registrar identity and
provider confirmation in the manual recovery case were simulated.

1. Repeat on staging with the real app return URL, configured webhook endpoint
   and test mail sink. Capture delivery status and provider retry history.
2. Compare one sandbox settlement with one local paid transition, matching
   amount and currency, and one visible student notice. Check both screens
   after refresh. Verify the deployment's database connection mode.
3. Rehearse an unresolved checkout with an authenticated registrar. Confirm
   the provider has no checkout or payment before authorizing any retry.
   Record who made the decision. Escalate conflicting evidence.
4. Turn the database cases into an opt-in regression suite with isolated
   fixtures before changing reconciliation logic. Keep provider credentials,
   payment links and raw callback data out of the repository.
