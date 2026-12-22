# Draft-first student document requests

## Intent

Students can check costs and correct selections without creating records, blocking
documents, or notifying anyone. Confirming any payment method creates an official
request. Booking pickup stays separate. A failed or abandoned online checkout
should leave a safe way to recover the same request.

## Approaches

- Editable pending requests reuse today's persistence and support cross-device
  recovery, but browsing still creates official records and duplicate restrictions.
- **Chosen: browser draft until payment method confirmation.** This keeps browsing
  private to the student and gives cash and online students the same commitment
  point. Drafts cannot follow the student to another device.
- Waiting for booking would delay cash records further, but would split the rules:
  online checkout already needs a request and payment ID before it can start.

## Student flow

```text
Select documents → Continue to payment → Review documents, total and method
       ↑                                      │
       └──────────── Edit documents ──────────┘
Confirm cash at pickup → Official request → Book pickup
Proceed to online checkout → Official request → Verified payment → Book pickup
```

Selecting a method alone changes nothing on the server. Explain the commitment
beside the final button. Allow discarding a draft. My proposal: keep document IDs
and a submission token in student-scoped session storage; survive same-tab refresh,
clear on discard, successful handoff or sign-out, and use memory if unavailable.
Never trust client prices. No draft rows, reference, notification, email, history
entry, or document reservation. No cross-device drafts or new booking/refund rules.

## Confirmation and recovery

- Require the signed-in student. Revalidate a nonempty, distinct set of active
  documents, ownership, overlap with other active requests, current prices and
  channel limits. Show changed fees for review before committing. Serialize
  conflicting submissions. Reuse the existing submission token for retries and
  recover the same request on a lost response. Send creation notices only once.
- Atomically create the pending request, items, reference, pending payment and
  event history with the confirmed channel. Cash locks documents immediately;
  only explicit CASH selection counts. For online, persist the checkout attempt
  before contacting Xendit. Never keep a database transaction open during network
  calls. Show the saved request even if checkout fails to launch.
- Provide recovery on the existing request and link from Track requests. Resume
  a live same-channel checkout. For edits, method changes or cancellation, offer
  to end an abandoned checkout and verify inactivity first. Browser navigation
  alone proves nothing. If completed, reconcile payment. If provider state is
  unknown, keep changes locked, explain why and allow a status refresh. A definite
  launch failure with no live session permits immediate recovery.
- My proposal: retain the confirmed total for retries and method changes when
  the document set is unchanged. Recheck channel limits against that total.
  Only changed selections trigger repricing of the full set at current rates,
  shown before the student confirms.
- My proposal: keep cash-to-online switching available on payable requests.
  Once cash was explicitly confirmed, its document lock survives method
  switches and failed online attempts. Check cash confirmation history, not
  the default payment method. This prevents switching from undoing the lock.
- Allow edits only on the student's pending, unpaid, unbooked request after
  unsuccessful online checkout without prior cash confirmation, or on legacy
  requests with no confirmed method.
  Keep edits local until reconfirmation. Discarding edits preserves saved items.
  Revalidate as above, excluding this request from overlap checks. Atomically
  replace items, reprice the payment, reset failed payment to pending, record
  the change and start the chosen method under the same reference. Keep prior
  attempt history. No duplicate creation notices. Cash, paid, refunded, booked,
  processing and terminal requests are locked against document edits.
- Keep existing cancellation eligibility and appointment rules. Expose eligible
  cancellation in the request flow too. Apply the checkout safety checks across
  all entry points, including tracker cancellation and switching to cash.
- My proposal: guard mutations by request version and checkout attempt identity.
  Serialize checkout start, edits, cancellation and payment updates; reject stale
  writes. Match callbacks to the correct attempt and amount. Log and flag any
  conflicting late success for staff reconciliation; never apply it to revised
  documents. Preserve existing verified payment, webhook and return-page checks.

## Verification and builder choices

Test draft navigation and zero writes, confirmation for every channel, duplicate
clicks, stale prices, competing requests, authorization, launch failure, active,
expired, unknown and completed sessions, retries, switches, edits, cancellation,
late callbacks, checkout/payment races and existing records. Check mobile and
desktop flows through tracking and booking. Update journey and payment docs.
Component boundaries, storage fallback details, schema changes for attempt
tracking, and concurrency primitives are builder choices within these guarantees.
