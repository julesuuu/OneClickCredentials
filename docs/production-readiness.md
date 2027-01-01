# Production readiness decision

**31 December 2026 · Proceed with the supervised thesis demonstration.
Hold real student records and live payments.** Follow the [demo checklist](thesis-demo-checklist.md)
with synthetic records. Use Xendit Test Mode only after confirming the demo
database, test key, return and callback destinations. Otherwise use simulated
cash on an isolated build. Open the registrar dashboard and Requests before
presenting, and reopen the record after any pickup change.

## Student UI follow-up · 31 December 2026

Local checks against the changes based on `319ce71` passed lint, TypeScript
and 112 focused offline tests. Browser checks used an isolated UI build with
synthetic responses. The [release gates](#release-gates) remain open.

- **Loading and accessibility.** [Dashboard retest](performance-baseline.md#student-dashboard-retest):
  median mobile LCP fell from 3.10 s to 1.03 s after removing the timed
  installation sheet and deferring UploadThing. The notification and photo
  controls passed the label checks. Confirm on [physical devices](physical-device-test.md#student-dashboard-retest).
- **Payment guidance.** While confirmation is pending, students are asked
  to check status and avoid another payment. Failed and expired checkouts
  direct anyone charged or unsure to the registrar. Synthetic return cards
  covered confirming, failed, expired, review and paid in both themes at
  360 and 1280 px. Only the paid card offered appointment booking. A simulated
  failure does not verify an actual provider decline or delayed settlement.
- **Photo privacy.** [Route tests](../src/app/api/profile-photo/route.test.ts)
  injected Cloudinary setup, stream and callback errors. Each returned an
  empty, private, non-cacheable 503 response and logged only
  `Profile photo operation failed`. Browser fixtures covered both upload
  clients, unavailable uploads and retrying a profile save without uploading
  twice. [Hosted log verification](records-verification.md#hosted-evidence-still-needed)
  is still required.

## 31 December 2026 final audit

**Candidate `088ff6e` · automated QA.** Only documentation changed since
`f68a71c`. The [hosted rehearsal at `faf9eec`](thesis-demo-checklist.md#hosted-rehearsal--31-december-2026)
covered one sandbox payment, rescheduling, a matching claim stub and a
single simulated release. The [stale rejection and completion retests](#two-release-blockers-reproduced-in-separate-registrar-sessions)
and [avatar replacement retest](records-verification.md#hosted-photo-rehearsal--31-december-2026)
passed on `f68a71c`. The earlier failures below are historical.

### Checks on this revision

- **Build and dependencies.** [Main CI](https://github.com/julesuuu/OneClickCredentials/actions/runs/52891425060)
  passed on PostgreSQL 16.16. An independent clean install from the locked
  dependencies passed lint, Next route type generation, TypeScript, Prisma
  validation, 1,207 offline tests, 54 PostgreSQL 17.12 tests and a production
  build. All 37 migrations applied to empty databases. Prisma found no
  difference between the migrated test database and the schema. Both full
  and production-only npm audits returned zero known advisories. The install
  still warns about deprecated React Email and Effect packages.
- **Test isolation.** The first local build tried to read a temporary test
  database socket under the project root. Moving the socket outside the build
  tree resolved it without source changes. Google OAuth warnings were expected
  because the local copy had no provider credentials.
- **Deployment.** GitHub reported a successful Vercel production deployment
  for `088ff6e`. Separate signed-out GETs to `oneclickapp.online` returned
  200 for `/` and `/auth/sign-in`, and 307 to `/auth/sign-in` with private,
  no-store caching for `/admin`. Full response times were 407, 646 and
  2,060 ms, one sample each. All three responses included CSP, HSTS,
  framing, MIME and referrer headers. Both Vercel telemetry scripts returned
  200 on the host. Field vitals and the exact revision behind the domain
  were not independently verified. No hosted data or configuration changed.
- **Access.** Seventeen local checks passed using signed-out requests and
  five separate sessions (two students, two registrars and a superadmin).
  Each student saw their own request and notification data. Opening the other
  student's request produced the streamed 404 fallback without its reference,
  even though the HTTP status was 200. Role redirects worked. Changing a
  registrar's role to student in the disposable database blocked the next
  staff read with the same session. Restoring the role restored access.
  All five sessions were signed out and the session table was empty.
- **Cash rehearsal.** With the original schema and 50,000 existing requests,
  a student submitted one new ₱150 cash request, booked January 12 PM and
  rescheduled to AM. Keyboard selection persisted and focus reached the
  **Appointment booked** heading. In a second Chromium session, the
  registrar saw AM, processed the request and marked it Ready.
  The student's rendered QR decoded to the
  reference. Completion was disabled until simulated payment. Completing
  once from Appointments left the request and pickup Completed, one paid
  event, one notice for each of six steps and no remaining claim stub for
  that request. No camera, real payment or document release was involved.
- **Mail.** The [local mail rehearsal](performance-baseline.md#interaction-and-mail-checks)
  confirmed that acceptance, refusal, missing configuration and temporary
  service failure produced distinct registrar messages. In each case
  Processing and one student notice persisted. A 1.5 s response delay
  pushed dialog closure past three seconds.
- **Logging.** The local production server logged two `UnauthorizedError`
  entries during checks that included anonymous redirects. The sampled log
  contained no synthetic account address, database connection string or
  test auth secret. Hosted upload failures require a separate check.
- **Performance.** At 500 synthetic requests every tested route met the proposed
  500 ms local p95 threshold. At 50,000, the registrar dashboard reached
  2.96 s and the default queue 892 ms. Student tracking also slowed when
  loaded alongside both. [Four temporary indexes](performance-baseline.md#index-experiment)
  reduced those staff p95s to 807 and 54 ms. All 3,840 timed reads passed
  their content checks. The indexes were removed. See the [workload, query
  plans and browser results](performance-baseline.md#31-december-2026-final-measurements).
- **Mobile and accessibility.** The install prompt brought median student
  dashboard LCP to 3.14 s in mobile simulation; after dismissal it was
  568 ms. At 360 and 1280 px, axe-core 4.14.1 scanned home, sign-in,
  both dashboards, new request, tracking, Requests, Payments and
  Appointments with WCAG A/AA tags through 2.2. No document overflow.
  Six of 18 scans flagged label mismatches: the visible **9+** badge
  had an accessible name with the exact unread count, and decorative
  initials had a photo action named for the student. Check both with voice
  input. Some contrast and ARIA checks were inconclusive. Physical-device
  and screen-reader acceptance remain open.

### What still blocks live use

| Owner | Evidence still required |
| --- | --- |
| Operations and registrar | Match the masked runtime database, direct migration target and backup source. Retire old writers, verify the next scheduled backup, rehearse restore and rollback within agreed limits, name a rollback owner and acknowledge a test alert. |
| Finance and payments | Reconcile current attempts, holds, amounts and receipts against Xendit. Rehearse a decline and delayed settlement on isolated targets. The [hosted success and repeat return](payment-recovery-verification.md#hosted-retest--31-december-2026--f68a71c) cover the immediate case. |
| Registrar and privacy lead | Confirm role refresh and session expiry in staging, verify failed-upload log redaction, approve retention, photo recovery and disposal, and record sign-off. |
| Engineering and support | Verify the staff workload and concurrent student reads on staging, check field performance and assistive technology, and agree on follow-up for uncertain mail delivery. Retain the [iCloud Junk warning](final-readiness-checklist.md#live-mailbox-checks). |

The [current demo backup policy](database-recovery.md) keeps encrypted
database dumps for seven days. It preserves photo references only. The
30 December drill with a separate file archive does not establish current
photo recovery. The [release gates](#release-gates) remain open.

## 30 December 2026 review

The findings and work estimates in this section describe the earlier
candidate. Use the [31 December decision](#31-december-2026-final-audit)
for current priorities.

Candidate [`8d356dc`](https://github.com/julesuuu/OneClickCredentials/commit/8d356dcdaaf0c19f75fe2ed42126916721d95816)
includes the safeguards in #182 and recovery notes in #183. Vercel reported
`READY` for `dpl_9mARZAKDEBgCFoYzrWes94JeTrA4` and the `oneclickapp.online`
alias pointed to this revision.
Automated QA used public GETs and read-only provider checks. All signed-in
actions used a local production build with disposable data. No hosted
configuration, payment, account or request was changed by this review.

### Two release blockers reproduced in separate registrar sessions

**Local fix verification · 30 December:** The working branch checks the
displayed status on rejection and the scheduled pickup version or explicit
absence on completion. All 1,178 offline and 53 disposable PostgreSQL tests
passed, including both decision orders, parallel submissions and four pickup
changes. Lint, TypeScript and the production build passed.

**Manual rehearsal · 30 December:** The tester confirmed both stale actions
were blocked using two registrar sessions and one student session on the
corrected local build. A separate database check found:

- The first request remained Processing with payment Pending and January 4 AM
  Scheduled. It had one Processing notice and no rejection notice.
- After rescheduling from January 4 AM to January 5 PM and reopening the
  record for release, both request and pickup were Completed. Payment stayed
  Paid at ₱150 with one paid event, one reschedule notice and one completion notice.

Both cases passed locally. The findings below describe the deployed `8d356dc`.
Verify the corrected revision after deployment before lifting demo precautions.

**Hosted retest · 31 December 2026:** On the deployed `f68a71c`, both stale
actions were blocked again using two registrar sessions and one student
session with synthetic records. The first registrar processed a fresh pending
cash request; the second registrar's rejection from the original Pending
dialog returned the refresh warning, leaving one Processing notice with the
payment Pending and the pickup Scheduled. After simulated cash receipt (Paid
at ₱150, one paid notice) and a reschedule from January 12 AM to January 13
PM, stale completion attempts from both the old Requests and Appointments
views were refused with no completion notice. A fresh Requests review then
completed the release once: request and pickup Completed, payment unchanged,
and one completion notice. The synthetic request was left Completed and all
sessions signed out. Parallel submissions and the new, cancelled and
replaced pickup variants remain covered by the disposable PostgreSQL suite
rather than the hosted browser run.

1. **A2 · An outdated rejection can override processing.** Two registrars
   opened one pending cash request. One processed it. The other confirmed a
   rejection from the original dialog. The request became Rejected; the
   pending payment and scheduled pickup were cancelled. On a second request
   the two browser actions were dispatched in parallel. PostgreSQL recorded
   Processing and Rejected notices 29 ms apart. The student saw both.

   [The dialog](../src/app/%28admin%29/admin/requests/RequestRecordDialog.tsx#L222-L234)
   sends the document revision. [Processing](../src/app/%28admin%29/admin/requests/actions.ts#L307-L321)
   leaves that revision unchanged. [Rejection](../src/app/%28admin%29/admin/requests/actions.ts#L379-L449)
   checks the status read at submission. A registrar can legitimately reject
   an unpaid Processing request after reviewing it, but the old Pending dialog
   still works. The earlier [concurrent trials](records-verification.md)
   did not expose this timing.

   **Retest:** Use a separate session per registrar. Test both submission
   orders, including a delayed confirmation after the first commit. Require
   one decision and one notice from the original view. Require a refresh
   before any new decision; retain rejection from a fresh eligible view.

2. **A4 · An outdated Requests dialog can close a replacement pickup.**
   Both staff views showed a Ready, Paid request for January 4 AM. The
   student moved it to January 5 PM. **Appointments → Mark completed**
   refused the old selection and left the new pickup Scheduled. **Requests →
   Mark completed** still showed January 4 AM and completed the January 5 PM
   pickup and request. Payment stayed Paid. No actual documents were released.

   [Appointments](../src/app/%28admin%29/admin/appointments/actions.ts#L218-L246)
   supplies the pickup ID and update time. The Requests dialog omits them;
   the [completion transaction](../src/app/%28admin%29/admin/requests/actions.ts#L323-L338)
   then closes the current scheduled pickup.

   **Retest:** Change, cancel or replace the pickup after opening each staff
   view. Include a booking created after the dialog showed none. Require a
   refresh with no completion or notice on stale input. After a fresh review,
   verify one completion and notice, including intentional early release.

### Evidence and limits

- **Build.** [Main CI](https://github.com/julesuuu/OneClickCredentials/actions/runs/52700117355)
  passed lint, type checking, 1,177 offline tests, 37 clean migrations, 46
  PostgreSQL 16.16 tests and the production build. `npm audit --omit=dev`
  found zero advisories. Full `npm audit` found one moderate advisory in
  development-only `minimatch` 11.0.20. No dependencies were changed.
- **Deployment.** `/` and `/auth/sign-in` returned 200. Anonymous `/admin`
  redirected to sign-in with `private, no-store`. Of 133 production requests
  on this revision from 07:07 to 07:29 UTC, 132 returned 200 and one returned
  307. The only runtime error, Unauthorized, matched that redirect. This
  short sample includes synthetic checks. Field vitals were unavailable.
- **Database.** The runtime selects `PG_DATABASE_URL` in Postgres mode.
  Vercel masks that value. Its binding to the Neon demo backup source
  remains unconfirmed. **Do not run migrations with the deployment settings:**
  `DIRECT_URL` was absent and the CLI fallback on that revision pointed to
  Prisma. [Current database configuration](database-hosting.md) removes the
  fallback. Verify a direct migration target against the runtime
  resource and backup before any change. Repeat after any provider switch.
- **Isolation.** Fifteen older production builds created after the runtime
  URL change and before #182 still appeared `READY`. An earlier preview
  retained its pre-separation database setting. This inventory cannot prove
  write access or retirement. Production and default preview share settings
  for authentication, mail, uploads and webhook verification. `BETTER_AUTH_URL`
  and `NEXT_PUBLIC_BASE_URL` matched the HTTPS demo origin. Confirm provider
  destinations and isolate credentials before enabling external tests.
- **Privacy.** A local log check found no test mailbox addresses, database
  URL or auth secret. The reviewed build logged raw errors and a file key on
  [photo verification and cleanup failures](https://github.com/julesuuu/OneClickCredentials/blob/8d356dcdaaf0c19f75fe2ed42126916721d95816/src/app/api/uploadthing/core.ts#L42-L53).
  The local fix uses fixed messages for these paths, previous-photo cleanup
  and the browser upload handler. Offline tests simulate download and deletion
  failures. The [30 December photo review](records-verification.md#profile-photo-access-review--30-december-2026)
  found a separate case where zero previous-photo deletions produced no warning;
  the local Cloudinary branch retains a reconciliation record for that outcome.
  Deployment-tier activation, private delivery and hosted failure logs still
  need verification.
- **A3 and A7.** The [encrypted restore](database-recovery.md#encrypted-demo-restore--30-december-2026)
  covered the migrated Neon demo source. A network-isolated recheck of the
  same backup compared 23 payments and 87 events with the
  [exception filter](../src/app/%28admin%29/admin/work-queue-filters.ts#L14-L24).
  No review or amount-mismatch events, holds, duplicate paid events or
  request/payment amount differences were found. The sole exception
  matched the [seeded unknown checkout](../prisma/demo-states.ts#L286-L309).
  The starting and active attempts also matched fixtures. This is a snapshot
  check. Live reconciliation against Xendit and the active database is open.
  The last successful scheduled backup preceded the migration; the verified
  post-migration pair was manual and expires January 6, 2027.

### Local walkthrough and performance

Automated QA ran `prisma generate`, `prisma validate`, `prisma migrate deploy`,
`npm run build` and `next start` against empty PostgreSQL 18.7 with synthetic
fixtures. Five independent Chromium 159 sessions used two students, two
registrars and one superadmin. No mail, upload or payment credentials were
provided. All five signed out, zero sessions remained and the temporary
build, database and credentials were removed.

- **A1.** Students saw separate request lists. One student's request returned
  Page not found for the other. Student access to staff pages and registrar
  access to superadmin accounts redirected. The superadmin demoted a signed-in
  registrar. An action from the open dialog left the request Pending and
  returned the operator to the student dashboard. Promotion restored access.
- **A2 and A4.** Unpaid cancellation persisted after refresh. AM/PM selection
  and rescheduling worked. Day 30 was available and day 31 disabled. A Ready
  unpaid request could not be completed. In a separate single-registrar
  rehearsal, closing a date cancelled the pickup and preserved Ready, Paid
  and the amount. Rebooking retained the decoded QR reference. AM/PM totals
  separated scheduled pickups from cancellation events. Fresh release from
  Appointments left one paid event, one completion notice and no student stub.
- **A5.** Closure history showed email skipped and the in-app notice remained.
  Missing configuration does not exercise mail refusal, timeout or bounce.
  Retain the [iCloud delivery warning](final-readiness-checklist.md#live-mailbox-checks).
- **A6.** Sampled workflows fit 360, 375 and 1280 px Chromium viewports.
  Keyboard booking and rescheduling worked. In the date closure dialog,
  Down moved focus to cancellation; Space selected it. On both student
  views axe reported 4.31:1 contrast for the [rejection reason](../src/app/%28student%29/dashboard/transactions/page.tsx#L241-L246)
  in light mode (14 px, minimum 4.5:1). Physical Android, screen reader,
  camera and sandbox return checks remain open for this build.

Local HTTP reads used Node 24.22.3, loopback, a four-connection pool, 11
users, five requests and 21 notifications. After five warm-ups per route,
25 batches of four concurrent reads checked HTTP 200 and expected content.
All 400 passed. Notification responses were `private, no-store`. The queue
check used all five references after a warm-up showed that the staff name
was absent from the HTML. These are warm, small-fixture results.

| Full response | Median | p95 |
| --- | ---: | ---: |
| Unread count | 19.4 ms | 27.5 ms |
| Notification feed | 18.6 ms | 20.6 ms |
| Student dashboard | 54.4 ms | 64.0 ms |
| Registrar requests | 55.6 ms | 74.0 ms |

### Release work in priority order

Estimates are working time with access available. Owners are proposed roles.
No registrar sign-off, recovery limits or named rollback owner were supplied.

| Priority | Owner · estimate | Evidence needed |
| --- | --- | --- |
| P0 | Engineering and QA · 1–2 days | Add failing regression tests for both staff cases, fix them and repeat the independent-session checks on the candidate. |
| P0 | Operations and registrar · 1–2 days | Verify all database targets, retire old writers, confirm the next scheduled pair, rehearse managed recovery, file restoration and rollback within agreed limits. Name the rollback owner and acknowledge an alert. |
| P0 | Finance and payments · 1 day | Reconcile current attempts, holds and receipts. Verify isolated Xendit Test Mode, decline, return, automatic callback, replay and delayed settlement. |
| P0 | Registrar and privacy lead · 1 day plus approval | Recheck role changes, file delivery and access, log redaction, retention, disposal and contact policy. Review upload failure logging before using real files. Obtain written approval. |
| P1 | Support and QA · 1–2 days | Rehearse mail failure and escalation, check iCloud placement, correct contrast and repeat keyboard, screen-reader, physical device and staging performance checks. |
| P2 | Maintainer · half day | Update the affected development dependency, audit again and rerun CI. |

## Historical baseline · 27 December 2026

The following observations predate the Neon demo migration. The earlier
Prisma restore applies to the resource tested at the time.

### Verified evidence

| Check | Observation | Limit |
| --- | --- | --- |
| Candidate | Local `c164feb` differs from `1195b49` only in documentation. Vitest passed 1,076 tests in 83 files. Lint, TypeScript, Prisma validation and production build passed. | The temporary integration harnesses are outside the repeatable suite. |
| Deployment | The three latest Vercel production deployments inspected were `READY`: `1195b495`, `5d53407b`, `0e1e67aa` on `main`. The latest was created 26 December at 13:35 UTC. The project uses Next.js and Node 24.x. | Build status does not verify critical workflows or the database behind the deployment. |
| Runtime | The 24-hour project summary contained three unauthorized errors, two invalid-origin events and one database-client concurrency deprecation warning. All group timestamps preceded the latest production deployment. | The summary spans environments. The origin and warning groups last referenced a non-production deployment. Do not infer current production failures or relax origin checks. |
| Detailed logs | The production error/fatal count query returned no groups in the most recent 50 minutes. | The service declined a 24-hour detailed query due to one-hour retention. Traffic volume and longer-term reliability remain unknown. |
| Local routes | Landing, authenticated student dashboard, registrar queue and notification API returned 200 and the four configured response headers. Both authenticated HTML pages returned private, no-store cache directives. | The local notification response lacked an explicit Cache-Control header. Confirm intended private caching behavior in staging. No cross-user response was observed. |
| Database | Both databases listed under the matching Prisma project were ready. The default is named Development; the other is a preview benchmark database. The backup listing returned zero entries for each. | See the recovery and webhook follow-ups below. Separate backup services remain unverified. |

### Recovery follow-up · 27 December 2026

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

#### Managed restore result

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

#### Remaining checks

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
