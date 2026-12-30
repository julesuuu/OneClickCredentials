# Notification reliability and missed email recovery

**27 December 2026 · `c164feb` · A5 development results**

The request status and student notice survived every simulated mail failure.
At the audited revision the registrar saw “Record updated.” even when
the mail service refused the message. Repeating the same status does not resend it.

**Remediation follow-up:** The request dialog now reports acceptance, refusal,
skipped sends, uncertain delivery and unchanged status separately. Tests cover
the action results and registrar messages with simulated provider responses.
The findings below describe the original audit. Staging delivery remains open.

## Development checks

Eleven checks passed against a disposable PostgreSQL 17.12 database with all
31 migrations applied. The temporary Vitest harness ran the application mailer,
server actions and notification API handlers. It supplied synthetic identities,
replaced Resend with a local stub and ran captured Next.js `after` callbacks
manually. No external mail was sent.

| Scenario | Observed result |
| --- | --- |
| Provider accepts, refuses, throws or lacks configuration (four cases) | Each update committed `Processing` and one unread notice. Only acceptance returned `emailSent: true`. Repeating the update created no second notice or send. Missing configuration skipped the provider entirely. |
| Slow provider | A separate student read saw the committed update and notice while the registrar action still waited. A concurrent repeat did not send again. |
| Database rejects the notice | A temporary constraint forced the insert to fail. The request stayed pending, the feed stayed empty and no email was attempted. After removing the constraint, one retry succeeded. |
| Cash payment and refund | Simulated mail exceptions left the payment refunded and the request and appointment cancelled. Three notices remained: paid, refunded and appointment cancelled. A duplicate refund scheduled no further email. |
| Registrar cancels pickup | The student notice existed before the deferred callback ran. Refusal preserved `APPOINTMENT_CANCELLED_BY_ADMIN`. A repeated cancellation scheduled no new job. Refund cancellation uses `APPOINTMENT_CANCELLED`. |
| Provider recovers | A failed processing email was not replayed on a duplicate action. The next valid transition sent the ready notice. Both notices remained in the feed. |
| Contact preference (historical) | The audited revision preferred a separate contact address. The [current policy](system-audit-follow-up.md#2-contact-email-privacy) requires a verified account address. |
| Feed and read state | With 25 unread notices, the feed returned 20 and reported 25 unread. Reading one twice left 24. Marking all twice changed 24 then zero. The other profile's count stayed unchanged. |

The six existing test files below passed 50 tests separately. They remain
available after removal of the temporary harness and database.

```sh
npm test -- email.test email-layout.test notification-update.test \
  document-request-status.test api/notifications/route.test recipient-email.test
```

## Findings and recommended changes

1. **P1 — Show the registrar when email needs follow-up.** The mutation in
   `src/app/(admin)/admin/requests/RequestRecordDialog.tsx:53–58` discards the
   result. `src/app/(admin)/admin/requests/actions.ts:211–213,269–293` returns
   `emailSent: false` for both a duplicate and a failed send. Distinguish
   accepted, failed, skipped and unchanged outcomes before adding a warning.
   Test that a duplicate never produces a false delivery alarm.
2. **P1 — Define how failed mail is recovered.** The examined status and deferred
   send paths log failures. They showed no persistent retry record. For critical
   notices, consider recording delivery attempts separately from the request
   transition. A retry must preserve the original business state and avoid
   duplicate notices. Treat a timeout as an uncertain outcome until checked.
3. **P2 — Measure the wait for email.** `src/lib/email.ts:83–130` waits for
   the provider. Measure the time from commit to the registrar response in A6.
   `src/app/(admin)/admin/notification-email.ts:5–11` schedules other emails
   after the response. Verify those callbacks on the deployed runtime.

## Registrar procedure for a missed email

For date closures, open the request’s cancellation history. Each affected
booking records the outcome for the student's grouped message. `pending`
can mean the background task stopped before recording a result. `unconfirmed`
requires a provider check; `failed` means the batch identified a rejection;
`skipped` means no verified recipient or missing sender configuration.
Provider acceptance does not establish inbox delivery. Older cancellations
have no inferred outcome. Never reverse and repeat a cancellation to resend.

1. Refresh the request and verify its reference, latest status and pickup date.
   Ask the student to check their transaction tracker and notification history.
   The bell displays only the most recent 20 entries.
2. If the status is correct, leave it in place. Do not repeat a payment,
   refund, rejection or appointment change to trigger email.
3. Verify the student's preferred contact through the school's approved
   process. Ask authorized support to check provider activity around the event
   time. Provider acceptance alone does not establish delivery. If there is no
   provider record, check sender configuration and application logs.
4. For time-sensitive pickup changes, use the school's approved alternate
   contact channel. Record the reference, time, outcome and follow-up owner
   in the restricted support system. Exclude raw mail bodies and credentials.
5. Escalate recurring failures or mismatches between the tracker and the
   committed record. Avoid resending an outdated status after a newer change.

## Staging checks still required

Use a test mailbox and synthetic accounts to confirm the registrar message,
student feed refresh and mail provider events. Rehearse a refusal, a delayed
response and a bounce after acceptance. Verify the support procedure with a
registrar. Browser rendering, real inbox delivery and deployed callback
execution remain unverified. See the [release checklist](superpowers/plans/2026-12-27-system-readiness.md).
