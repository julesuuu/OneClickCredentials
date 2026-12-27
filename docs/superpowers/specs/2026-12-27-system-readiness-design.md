# OneClickCredentials readiness audit specification

**Decision:** Review the system before selecting fixes or performance work.
The registrar needs to know whether a student can pay once, track a request
accurately and collect the right documents, including after an interruption.

[Audit report](../../system-readiness-audit.md) ·
[Verification plan](../plans/2026-12-27-system-readiness.md)

## Approaches

Optimizing individual pages first could improve latency while leaving payment
recovery untested. A full staging rehearsal gives stronger operational evidence
but needs isolated data, provider credentials and release infrastructure.
Start with repeatable local checks and a source review. Use the resulting gaps
to scope the staging rehearsal and choose changes in separate reviews.

## Scope and constraints

- Cover the student, registrar and superadmin workflows, PostgreSQL, Xendit,
  uploads, email, notifications, UI, release checks and recovery.
- Keep the audit documentation-only. No application, dependency, schema or
  deployment changes. No live payments, production writes or real student data.
- Use the existing offline suite and build. Record the revision, environment,
  commands and limitations. Trace important decisions to source or test names.
- Distinguish observed behavior, documentation discrepancies and unverified
  scenarios. Missing repository evidence cannot establish provider settings.
- Record only synthetic references and aggregate metrics. Exclude personal
  details, session values, credentials, provider payloads and database dumps.

## Acceptance criteria for release evidence

| ID | Required outcome | Evidence |
| --- | --- | --- |
| A1 | Students see their own records; staff actions respect role and attribution. | Two student accounts, admin and superadmin complete the role checklist. |
| A2 | Retrying confirmation produces one request; concurrent decisions produce one valid transition. | Compare committed rows, revision and notifications across independent sessions. |
| A3 | A verified payment settles once. An uncertain outcome prevents another charge until resolved. | Match sandbox settlement to local payment, attempt and event history. |
| A4 | Eligible students can book, reschedule and collect. Completion requires payment. | Cash and online journeys, date boundaries and cancellation results. |
| A5 | A failed email leaves committed status and in-app notice intact. | Mail sink result, refreshed student view and staff recovery procedure. |
| A6 | Critical journeys work on mobile and keyboard; performance is measured consistently. | Record viewport, browser, focus, errors, timings and query plans. |
| A7 | The candidate builds, upgrades and recovers in isolation. | Check logs, migration rehearsal, restore timings and rollback decision. |

## Completion and decision rules

The local review is complete when each area has evidence or an explicit
limitation, and each open item has a priority, estimated effort and verification
step. Release approval requires separate staging results for A1–A7. Hold release
for unresolved payment, privacy, data integrity or recovery failures. Record the
owner, rationale and review date for any accepted lower-priority exception.
Repeat affected checks after each fix.
