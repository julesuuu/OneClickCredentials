# Production readiness decision

**27 December 2026 · Hold release sign-off for real student records and payments.**

The application is already deployed. The remaining decision is whether to
rely on it for live operations. The review used local tests and read-only
deployment and backup metadata. No provider configuration was changed.

## Verified evidence

| Check | Observation | Limit |
| --- | --- | --- |
| Candidate | Local `c164feb` differs from `1195b49` only in documentation. Vitest passed 1,076 tests in 83 files. Lint, TypeScript, Prisma validation and production build passed. | The temporary integration harnesses are outside the repeatable suite. |
| Deployment | The three latest Vercel production deployments inspected were `READY`: `1195b495`, `5d53407b`, `0e1e67aa` on `main`. The latest was created 26 December at 13:35 UTC. The project uses Next.js and Node 24.x. | Build status does not verify critical workflows or the database behind the deployment. |
| Runtime | The 24-hour project summary contained three unauthorized errors, two invalid-origin events and one database-client concurrency deprecation warning. All group timestamps preceded the latest production deployment. | The summary spans environments. The origin and warning groups last referenced a non-production deployment. Do not infer current production failures or relax origin checks. |
| Detailed logs | The production error/fatal count query returned no groups in the most recent 50 minutes. | The service declined a 24-hour detailed query due to one-hour retention. Traffic volume and longer-term reliability remain unknown. |
| Local routes | Landing, authenticated student dashboard, registrar queue and notification API returned 200 and the four configured response headers. Both authenticated HTML pages returned private, no-store cache directives. | The local notification response lacked an explicit Cache-Control header. Confirm intended private caching behavior in staging. No cross-user response was observed. |
| Database | Both databases listed under the matching Prisma project were ready. The default is named Development; the other is a preview benchmark database. The backup listing returned zero entries for each. | See the recovery and webhook follow-ups below. Separate backup services remain unverified. |

## Recovery follow-up · 27 December 2026

Prisma reported point-in-time recovery on both Development and the preview
benchmark database. Each had a 12-hour plan window, zero days of backup
retention and no listed backups. At 07:07 UTC the reported restore range
was approximately 19:07 UTC on 26 December through 06:57 UTC on 27 December.
The latest point was about ten minutes behind the check. This observation
does not guarantee a maximum data loss or prove a successful restore.

Vercel's partial environment inventory showed production-specific database
settings and a database URL scoped across environments. The branch filter
returned no overrides for `fix/readiness-remediation`. The runtime selects
`DATABASE_URL` in Accelerate mode and `PG_DATABASE_URL` in Postgres mode
(`src/lib/database-config.ts`). Variable names alone cannot identify the
database. No values were decrypted.

The [sandbox follow-up](payment-recovery-verification.md) confirmed that
the deployed webhook wrote to Development. Two synthetic settlements there
matched Xendit's identifiers. This evidence applies to the tested route and
deployment. Verify environment separation before live use.

### Managed restore result

On 27 December, Prisma restored Development to a separate database at
the latest available point, **07:01:16.997 UTC**. Prisma recorded target
creation at 07:10:57 UTC. SQL comparisons completed by 07:12:51 UTC,
roughly two minutes later. These timestamps include verification work
and come from different service clocks. They do not measure application
failover time.

- Source and restore had 19 public tables and 31 completed migrations.
  Counts matched for users, profiles, requests, items, payments, payment
  events, checkout attempts, appointments, notifications and uploads.
- All 26 aggregate rows matched across request and payment statuses,
  event types, appointment statuses and slots, upload sizes and orphan
  checks. Paid and overall payment amounts matched. Neither database
  had payments without a matching request.
- The comparison used the current source, without pausing writes.
  It cannot prove row-level equivalence or recover external file contents.
  The temporary target was removed and Development remained ready.

### Remaining checks

Before sending staging writes, confirm the deployed database identity and
separate preview database, payment callbacks, mail and uploads. Some provider
settings span production and preview. Compare records and stored files using the
[recovery runbook](database-recovery.md). Record elapsed time and the last
recovered write against registrar-approved limits.

## Release gates

1. **Recovery — operations and registrar.** Identify the actual production
   database and confirm environment separation using provider resource IDs.
   Record backup schedule, retention, latest successful recovery point,
   file storage coverage and maximum tolerable downtime and data loss.
   Restore into an isolated target and run the [recovery procedure](database-recovery.md).
   Verify the previous release against its matching snapshot. Reconcile later
   writes before reopening payment processing.
2. **Payment — payments engineer.** In staging, complete one sandbox checkout
   through the deployed return URL and provider webhook. Verify automatic
   delivery, retry, settlement, local amount, actor history and one notice.
   Confirm a delayed settlement cannot cause a second payment. Follow the
   [development rehearsal](payment-recovery-verification.md).
3. **Identity and records — registrar and QA.** Run two student sessions, two
   registrars and a superadmin through the [role and workflow checks](records-verification.md).
   Include real session refresh, role changes, synthetic file delivery, stale
   edits, cancellation, pickup time and release. Confirm approved origins and
   callback destinations match the staging environment.
4. **Delivery and monitoring — support and operations.** Use a mail sink for
   refusal, timeout and bounce checks. Trigger a synthetic reconciliation
   alert to an agreed recipient, record acknowledgment and escalation, then
   confirm observability retention meets support needs. Check Vercel field
   telemetry and provider status using aggregate evidence only.

## Go or hold

Keep the decision open until the [A1–A7 checklist](superpowers/plans/2026-12-27-system-readiness.md)
has evidence, owners and dates. Record the candidate SHA and deployment,
recovery limits and actuals, test results, rollback owner and registrar
approval. Stop on an unmatched payment, unintended record access, wrong
pickup or release, or a failed recovery objective. Lower-priority exceptions
need an owner, rationale and review date. Do not copy credentials or student
records into this report.
