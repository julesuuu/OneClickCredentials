# Capstone functional audit

28 December 2026 · Application revision `fcace95` · Isolated PostgreSQL 17.12

The tested release and payment safeguards held. The follow-up changes below
address the differences between the audited revision and the student instructions.

## Cancellation cutoff

The [Terms of Service](../src/app/(legal)/terms-of-service/terms-of-service.tsx)
say requests may be cancelled before processing begins. In two separate
database checks, the student cancelled an unpaid cash request with no
booking at **Processing** and at **Ready**. Each time, both the request and
payment became Cancelled. The [tracker](../src/app/(student)/dashboard/transactions/page.tsx)
and [server action](../src/app/(student)/dashboard/requests/actions.ts) use
the same underlying [cancellation rules](../src/lib/request-rules.ts).

**Follow-up:** Self-service cancellation now requires Pending (shown as
Submitted), with the existing payment, checkout and pickup restrictions.
The server checks the status again when writing. Both database cases now
reject cancellation without changing the request or payment or adding
events or notices. Students contact the registrar after processing starts.
This does not add an override or automatic refunds.

## Other questions a panel may ask

- **When is payment due?** The revised terms distinguish online payment before
  booking from cash at pickup. Both require confirmed payment before release.
- **Does booking guarantee readiness?** A pending cash request can be booked.
  The [booking email](../src/app/(student)/dashboard/appointments/actions.ts)
  now confirms the slot and directs students to check Ready before travelling.
  Contact the registrar if preparation is still underway on the pickup date.
- **What proves the student can collect?** The claim QR identifies a request.
  Staff check the current record, payment and valid ID. The English and
  Filipino pickup guides now describe the claim stub and manual reference
  fallback. Ready emails include the valid ID and 30-day reminders with or
  without a booking.

## Evidence and boundaries

The [database suite](database-tests.md) covers independent student accounts,
stale role data, duplicate submissions, document availability, price changes,
checkout recovery, cancellation, registrar rejection, early pickup, concurrent
release, notifications and email timeout. It calls application actions and
notification handlers with synthetic sessions. No real money, email delivery,
hosted database or browser interaction was involved in this run.

The [payment verification](payment-recovery-verification.md) records earlier
sandbox results. A provider-declined GCash transaction, external email delivery,
physical camera scanning and assistive technology remain separate checks.
