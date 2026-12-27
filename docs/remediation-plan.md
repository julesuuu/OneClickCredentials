# OneClickCredentials remediation plan

**27 December 2026 · Proposed order after the local audit**

Start by confirming the deployed database and recovery coverage. In parallel,
repeat the pickup time test with a physical keyboard. Keep the application
unchanged until the evidence identifies the smallest necessary fix.

The [release decision](production-readiness.md) remains on hold. P0 items
are required evidence, not confirmed incidents. Estimates assume testing
environments and access are available. Owners are suggested roles.

## P0 — Before live operations

| Order | Owner and effort | Work | Acceptance evidence |
| --- | --- | --- | --- |
| 1 | Operations + registrar, 1–2 days | Confirm database binding, backup retention, storage coverage and recovery objectives. Run [A7](database-recovery.md) with a managed backup. | Timed restore, matching records and totals, rollback rehearsal and acknowledged alert. |
| 2 | Payments engineer, 1 day | Repeat [A3](payment-recovery-verification.md) through the deployed sandbox integration. | One settlement, one paid transition, matching identifiers and correct recovery after interrupted persistence. |
| 3 | QA + registrar, 1–2 days | Complete [A1, A2 and A4](records-verification.md) using independent browser identities and synthetic records. | Correct ownership and attribution, one winning decision, correct pickup and no unpaid release. |

## P1 — First implementation and verification work

- [ ] **Pickup selection and focus** · frontend + QA, half to one day.
  Reproduce the [keyboard sequence](accessibility-verification.md) using real
  key holds and rapid navigation. Add a regression test for the checked and
  persisted time. If reproducible, correct the control before release. Confirm
  that booking completion is announced and focus lands predictably.
- [ ] **Registrar email feedback** · application engineer, one day. Preserve
  the action result in `RequestRecordDialog.tsx`. Distinguish accepted, failed,
  skipped and unchanged. Test rejection, timeout and repeated status updates.
  A failed send must leave the committed update intact. Follow the
  [support procedure](notification-verification.md).
- [ ] **Delivery recovery** · support + engineering, 1–2 days for policy and
  tests. Decide which notices require durable retry. Verify provider status
  before retrying an uncertain send. A retry must never repeat a financial
  action or send obsolete pickup instructions.
- [x] **Database regression checks** · engineering. Run the
  [opt-in PostgreSQL suite](database-tests.md) for the nine covered cases.
- [x] **Automated release checks** · engineering. The [Readiness workflow](database-tests.md#github-actions)
  runs lint, type checking, offline tests, clean migrations, database tests
  and a production build on pull requests and pushes to `main`.

## P2 and P3 — Measure first, then polish

- [ ] **Performance** · one day. Repeat the [queue index comparison](performance-baseline.md)
  with representative traffic and writes. Profile the landing page during
  first interaction on a phone. Require repeatable end-to-end gains before
  adding indexes, changing prefetch behavior or deferring uploads.
- [ ] **Accessibility** · one day. Verify date labels with speech input,
  assistive technology and contrast checks. Correct the appointment empty-state
  heading. Retest both themes and 320 px layouts.
- [ ] **Maintenance** · half a day. Correct the lifecycle guide's server
  transition rules. Resolve the Vite configuration warning without losing
  test discovery. Review text wrapping after functional issues are addressed.

For each change, capture the failing case, ship a focused fix, repeat affected
checks and attach redacted evidence to the [verification plan](superpowers/plans/2026-12-27-system-readiness.md).
Reassess priorities if staging identifies a data integrity or payment failure.
