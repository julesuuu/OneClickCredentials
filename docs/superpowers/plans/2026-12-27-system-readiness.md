# System readiness verification plan

**Goal:** Collect the evidence required for a release decision.

**Architecture:** Run the production build against disposable PostgreSQL and
Xendit sandbox accounts. Use separate browser sessions and a test mail sink.

**Stack:** Next.js 16, Prisma, PostgreSQL, Better Auth, Xendit, Vitest.

**Spec:** [Acceptance criteria](../specs/2026-12-27-system-readiness-design.md)
· [Local results and priorities](../../system-readiness-audit.md)

## Global constraints

- [ ] Record candidate SHA, environment, tester and date. Confirm all services
  are isolated, outbound mail is captured and only synthetic records are used.
  Stop if any destination is uncertain.
- [ ] Prepare two students with complete profiles, two registrars, a superadmin,
  two document types and open and closed pickup dates. Start each case with
  fresh fixtures. Use separate database connections for concurrency checks.
- [ ] Reproduce the five local checks in the report. Record any change in test
  discovery, warnings or build results.

## Review focus

Run the ordinary online journey first: sign up, complete the profile, confirm a
request, pay, book, process, mark ready and release. Compare references, totals
and visible status between student and registrar at each step. Then repeat the
affected parts with concurrent actions, interrupted settlement, date changes,
failed mail and restored data.

### A3 — Payment integrity (payments engineer)

[Development results](../../payment-recovery-verification.md): seven database
cases passed. Keep the staging checks open until deployed delivery is observed.

- [ ] Complete one sandbox session. Vary delivery order: webhook first, return
  first, then both together. Use sandbox redelivery for a duplicate. Compare
  provider settlement, local `Payment`, `CheckoutAttempt`, `PaymentEvent` and
  student notices. Expect one settlement and one paid transition; retain
  legitimate review events.
- [ ] In the isolated test harness, simulate a failed local commit after provider
  success. Restore persistence and reconcile the same session. Confirm eventual
  agreement without starting another checkout or duplicating the paid notice.
- [ ] With an unresolved attempt, verify staff can see the reference and the
  student cannot start a second payment. Follow the [recovery rules](../specs/2026-12-22-checkout-recovery-design.md).
  Verify a confirmed expiry permits retry and a late completion goes through
  reconciliation. Stop and escalate any unmatched settlement.

### A1, A2 and A4 — Records and release (registrar and QA)

[Development results](../../records-verification.md): server actions and
database checks passed with simulated identities. The browser checklist remains open.

- [ ] In each student's workspace, compare requests, transactions, photos and
  notices with that student's fixtures. Check the admin and superadmin account
  lists against their assigned roles. Confirm staff-assisted activity records
  the acting staff member where required.
- [ ] Confirm the same submission twice concurrently. Expect one request,
  one set of items and one associated payment. Repeat with separate submissions
  sharing an active document type; verify the overlap rule.
- [ ] Open one pending record in both registrar sessions. Race processing and
  rejection. Expect a single winning decision and matching notice. Refresh both
  views. Repeat after the student revises documents; stale decisions must fail.
- [ ] Cancel an eligible unpaid request. Verify its terminal status after
  refresh. Repeat with active checkout and verify cancellation stays blocked.
- [ ] Book pending cash, reschedule to an open day and verify closed dates are
  unavailable. Check both ends of the booking window across Manila midnight.
  Test a past no-show separately. Verify unpaid completion is blocked, then
  record payment and complete once. Compare the student's final status.

### A7 — Release and recovery (operations)

[Development drill and runbook](../../database-recovery.md): both schema
versions restored successfully on a second local PostgreSQL cluster.
Complete the following against the staging deployment and its managed backups.

- [ ] Agree on maximum data loss and recovery time with the registrar before
  the drill. Identify the on-call owner, backup scope and rollback candidate.
- [ ] Apply committed migrations to an empty disposable database and a copy
  of the previous synthetic release. Compare schema, row counts, relationships
  and payment totals. Capture the migration result for both.
- [ ] Restore a synthetic backup into a separate environment. Measure elapsed
  time and the latest recovered record. Reconcile payments before resuming
  checkout. Verify the previous build can read the restored data.
- [ ] Route a test notification for failed reconciliation to the designated
  recipient. Record acknowledgment and escalation steps. Hold release if
  recovery misses the agreed limits or the owner cannot be reached.

### A5 and A6 — Delivery and usability (QA)

[A5 local results and registrar procedure](../../notification-verification.md):
provider failures were simulated. Verify deployed mail handling and the
student and registrar views in staging.

[A6 performance baseline](../../performance-baseline.md): compare staging
results with the local build using the same route, sample size, cache state
and concurrency. Record the deployment's connection mode and network latency.

- [ ] Make the mail sink reject one status email. Refresh the request and
  notification list. Confirm the committed state and one in-app notice remain.
  Document how staff check delivery and contact the student without repeating
  the business action.
- [ ] Repeat confirmation and pickup with keyboard alone and at 375 px and
  1280 px widths. Verify focus after dialogs, visible validation, loading,
  empty and retry states, and no obscured primary action.
- [ ] Record device, network, dataset size and concurrency. Compare five cold
  and five warm runs per landing, dashboard and queue page. Keep lab timings
  separate from field p75 targets: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.
- [ ] Collect at least 100 samples per internal endpoint under the same load.
  Report p95 and error rate separately for notification count, feed and queue
  reads. Investigate p95 above 500 ms. Review PostgreSQL query plans for the
  slowest reads. Treat these thresholds as proposed targets.

## Decision record

Local [accessibility checks](../../accessibility-verification.md) and the
[production readiness review](../../production-readiness.md) are complete.
The [remediation plan](../../remediation-plan.md) lists the open release gates.
Leave staging items unchecked until their evidence is recorded.

For each case record `ID | SHA | environment | date | owner | expected | observed |
pass/fail/blocked | redacted evidence | follow-up`. Attach aggregate results
only. A blocked case stays open.

- [ ] Review failures by user impact. Add a regression test before each fix
  and rerun the affected cases. Record accepted exceptions with review dates.
- [ ] Obtain registrar and engineering decisions against the specification.
  Record release or hold, remove test fixtures and retire the isolated services.
