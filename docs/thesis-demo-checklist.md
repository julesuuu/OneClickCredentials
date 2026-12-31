# Thesis demonstration checklist

Use synthetic records and Xendit Test Mode only. The hosted thesis demo and
local development use different databases. Keep both browser sessions on
the same deployment. Never copy a payment or a login between environments.

**31 December rehearsal conditions:** Use one registrar. Reopen the record
before acting, especially after a reschedule. The deployed safeguards blocked
both [stale staff actions](production-readiness.md#two-release-blockers-reproduced-in-separate-registrar-sessions)
in the `f68a71c` retest. Only documentation changed in `faf9eec`.
Use an isolated local build with simulated cash if the hosted
database or outbound destinations are uncertain.

## Before presenting

- [ ] Confirm the build and database. Sign in with separate student and
  registrar browser profiles. Keep credentials, provider logs and keys off screen.
- [ ] Confirm the registrar dashboard finishes loading, including **Needs
  attention** and **Today’s pickups**. Keep **Requests** open in a second tab.
- [ ] In **Availability**, open a future school day within the booking window.
  Confirm a document is active and the student has no pending request for it.
- [ ] Verify the test key, return address and callback destination. If uncertain,
  use **Cash at pickup** on a fresh synthetic request. Never enter a real wallet.
- [ ] Confirm a recent matching [database backup](database-recovery.md).
  It holds photo references only. Keep a synthetic photo available for re-upload.
  Use test mailboxes or disable outbound mail. Explain that in-app notices remain available.

## Walkthrough

1. **Student:** Show the read-only account email and the Security link. Choose
   **Request documents**, select one document and explain the total.
2. **Payment:** Select GCash only with the sandbox confirmed. Show the test
   payment page, complete it once and return to **Payment confirmed**.
   For cash, explain that the registrar records payment at pickup.
3. **Pickup:** Select an open date and PM. Confirm, then use **Manage pickup**
   to reschedule to AM. Show the updated appointment in **Track requests**.
4. **Registrar:** Find the same reference in **Requests**. Compare the student,
   document, amount and pickup. Select **Process request**, then **Mark ready
   for pickup**. Refresh the student view and show the claim stub.
5. **Simulated release:** Match the stub against the synthetic identity. For
   cash, record receipt once. Reopen the booking in **Appointments**. Check
   the reference, date, AM/PM, **Ready** and **Paid** before selecting
   **Mark completed**. Stop if anything differs. Show the completed request
   and pickup in the student view. Check notifications and sign out on both devices.

## If something goes wrong

- Slow dashboard: open **Requests** directly at `/admin/requests` and use the
  reference. Check the rendered page even if the server returned HTTP 200.
- Uncertain payment: stop. Check the existing transaction and the provider
  record. Do not pay again or mark it as cash. Follow the
  [payment recovery procedure](payment-recovery-verification.md).
- Missing email: use the in-app notice and **Track requests**. Do not repeat a
  status change to resend a message.
- Network unavailable: use a prepared, redacted walkthrough and label it
  as recorded. Do not claim live payment or webhook success.

## Hosted rehearsal · 31 December 2026

**Passed on `oneclickapp.online` (`faf9eec`).** Vercel showed the deployment
as Ready and production settings selected PostgreSQL. The operator confirmed
the demo database, test mailboxes, Xendit Test Mode and callback and return
destinations. The masked database target and payment key were not independently
verified. Signed-out access to `/admin` redirected to sign-in.

1. In separate browser profiles, the student saw the read-only email and
   Security link. The registrar saw Needs attention and Today’s pickups.
2. The student requested a Certificate of Grades. The operator completed
   one ₱150 GCash simulation on Xendit staging. OneClick showed Payment
   confirmed. The student booked January 14, 2027 PM and rescheduled to AM.
   Track requests and the registrar record both showed AM and Paid.
3. The registrar processed the request and marked it ready. The displayed
   QR code decoded to the correct reference, and the synthetic name matched.
   This check decoded the rendered image directly; it did not exercise a camera.
4. After verifying Ready, Paid and the AM slot in Appointments, the registrar
   completed the simulated release once. The student saw the request and
   pickup Completed, ₱150 Paid and no claim stub. The in-app feed showed one
   notice each for payment, booking, rescheduling, processing, readiness and
   completion. Both sessions were confirmed signed out.

This run did not verify mailbox delivery, provider reconciliation or backups.

## Hosted rehearsal · 28–29 December 2026

On `oneclickapp.online` (`3f5e85d`), the student and registrar signed in
with email and password. The registrar dashboard rendered the queue, today's
pickups and recent activity. In a separate [iPhone Safari retest](physical-device-test.md#hosted-retest--29-december-2026),
the tester confirmed Google sign-in, the completed student view and registrar
QR lookup using a different demo student's stub.

- The student requested a ₱100 Certificate of Good Moral Character. The
  [Xendit sandbox webhook](payment-recovery-verification.md#hosted-rehearsal--2829-december-2026)
  settled it while the browser return was blocked. After signing back in,
  the student resumed the paid request from **Track requests**.
- Both roles showed January 4, 2027 PM, then AM after rescheduling. The
  registrar processed the request and marked it ready. The student opened
  the claim stub with a QR code. Identity, reference, document, slot and
  payment matched the registrar view. This request's QR code was not scanned.
- After simulated early release, both roles showed a completed request,
  completed AM pickup and paid payment. The student feed showed one notice
  each for payment, booking, rescheduling, processing, readiness and completion.
  Both browsers returned to sign-in. The synthetic records remain available.

## Rehearsal evidence · 28 December 2026

Local HTTPS on `5d35a8d`, with the dashboard timeout change retested on
`fix/thesis-demo-readiness`. Chromium emulated an iPhone 14 at 390 × 844;
desktop was 1440 × 900. This was a browser rehearsal, not a physical phone test.

- The student requested a ₱100 Certificate of Good Moral Character and used
  Xendit's GCash simulator. The return page settled the payment. Two authenticated
  local callback replays returned 200 with one paid event and one payment notice.
  A deployed webhook POST returned 200 in the same window, but the deployment
  uses a different database. Automatic settlement on a matching hosted database
  remains unverified for this run.
- PM booking, AM rescheduling, processing, ready status, claim stub and simulated
  release passed. Both roles saw the completed pickup. Six in-app notices covered
  payment, booking, rescheduling, processing, readiness and completion. Local
  outbound email was disabled. The completed synthetic record remains for review.
- The student was redirected away from the registrar queue. Both sessions
  signed out and zero QA sessions remained. The student dashboard and transaction
  list, registrar dashboard and request list fit both tested viewport widths.
- The original registrar dashboard repeatedly hit Prisma's five-second timeout.
  A 15-second limit scoped to its consistent read allowed both layouts to load;
  the first desktop retest took about 7.4 seconds. Recheck the deployed build
  on the presentation network. This change allows more time for the same queries.
