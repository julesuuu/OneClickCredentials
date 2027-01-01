# System audit follow-up and database separation

**28 December 2026 · Candidate `6d6a1a7` · Release sign-off on hold**

**Thesis development only.** The project owner confirmed there are no real
students or users yet. Vercel Production hosts the thesis demo. Approval
for real student data and live payments remains a separate decision.

**Database settings separated on 28 December.** Restart local processes and
recreate any containers that loaded the old settings. Use only previews built
after the change. Older deployments can retain access to demo records. Keep
outbound email, uploads and payment tests paused until their routes are checked.

## 1. Verify database separation

**Suggested owners:** deployment administrator and database operator.

The [payment rehearsal](payment-recovery-verification.md) traced a deployed
sandbox settlement to a Prisma database named `Development`. The Vercel
inventory showed a `DATABASE_URL` shared across environments, production-specific
Postgres settings and a preview branch override. A database name or variable
scope alone cannot establish which database a given deployment uses.

### Identify the effective connection

The table records the December audit. For the current configuration, see
[database setup and cutover](database-hosting.md).

| Process | Setting that selects the target |
| --- | --- |
| App with `DATABASE_MODE=accelerate` or mode unset | `DATABASE_URL` |
| App with `DATABASE_MODE=postgres` | `PG_DATABASE_URL` |
| Prisma CLI, including migrations | `DIRECT_URL` when set, otherwise `DATABASE_URL` |

Sources: [runtime configuration](../src/lib/database-config.ts) and
[Prisma CLI configuration](../prisma.config.ts). Direct and pooled endpoints
can represent the same database. Compare provider resource IDs, not hostnames.

### Read-only verification

1. Identify the current production deployment, an ordinary preview, any preview
   with branch overrides, local development and each migration job. Record the
   deployment or job revision and date. Check the configuration used at deploy
   time because current project settings may differ.
2. For each process, identify the effective variable using the table above.
   Trace it to the database and credential in the provider console or approved
   secret inventory. Check webhook destinations against the same deployments.
3. Compare the underlying database IDs and credential access privately.
   Verify that non-production credentials cannot write to production. A
   branch-specific override does not establish coverage for ordinary previews.
4. Confirm with the operator which database is intended for production, which
   holds existing records, and which is covered by the restore procedure.
   Do not create test records, run migrations or change connections to prove identity.

Use consistent aliases such as `DB-A` for verified IDs below. Keep the mapping
private. Never paste connection URLs, keys, student data or raw logs into Git.

The following table describes the **pre-change** settings.

| Environment | Revision / date | Runtime mode / DB alias | Migration DB alias | Isolation evidence |
| --- | --- | --- | --- | --- |
| Production | `6d6a1a7` / 28 Dec | Postgres, production `PG_DATABASE_URL` | No automatic migration in build | Resource ID pending; shared `DATABASE_URL` also present |
| Default preview | `6a6edf85` / 28 Dec | Accelerate, shared `DATABASE_URL` | No automatic migration in build | Deployment has no Postgres override |
| Branch-specific preview | `perf/database-and-react-optimization` / settings only | Postgres, branch `PG_DATABASE_URL` | No automatic migration in build | Branch also overrides `DATABASE_URL`; target unconfirmed |
| Local development | `6d6a1a7` / 28 Dec | Accelerate, local `DATABASE_URL` | Local `DIRECT_URL` | Both roles have insert privileges and matching test aggregates |
| Readiness CI | `6d6a1a7` / 28 Dec | Disposable PostgreSQL | Same disposable cluster | [Test setup](database-tests.md); independent of deployed records |

### Evidence from 28 December 2026

- The production and ordinary preview deployment inventories confirm the
  variable names above. Vercel scopes the same `DATABASE_URL` entry to
  production, preview and development. Neither deployment lists `DIRECT_URL`.
  The build runs `next build`; installation generates the Prisma client.
  Running the Prisma CLI with only the production deployment variables would
  select the shared URL, even though the app selects `PG_DATABASE_URL`.
- The local `.env`, `.env.local` and `.env.docker` files contain identical
  `DATABASE_URL` values. No comparison to decrypted Vercel secrets was made.
  Read-only checks via local runtime and CLI connections returned different
  roles, the same database name and earliest migration ID, and matching counts:
  three requests during the iCloud test window and two requests and two
  bookings during the Gmail test window. The times match the [email
  checklist](final-readiness-checklist.md). This is strong evidence of shared
  data, but a copy can have matching records. No write was attempted.

### Approved two-database setup

| Consumer | Intended database | Verification |
| --- | --- | --- |
| Vercel Production (thesis demo) | Keep the current database and data | Confirm the existing binding without changing it |
| All Vercel previews | Shared testing database | Check ordinary previews and branch overrides |
| Local app, Docker and Prisma CLI | Same testing database as previews | Check both runtime and migration connections |
| GitHub Actions | Disposable PostgreSQL | Keep the existing workflow |

Local and preview writes will be visible to each other. Use synthetic fixtures
and coordinate schema changes. Reuse the benchmark database only after checking
its ownership, contents and migration history. Do not reset or copy demo data.

### Changes and verification · 28 December 2026

- The demo kept its production deployment, `DATABASE_MODE=postgres` and
  `PG_DATABASE_URL`. The previously shared `DATABASE_URL` is now production-only.
  The production CLI target still needs independent confirmation before migrations.
- The existing benchmark database had all 31 migrations, no unfinished migrations
  and zero users, document types, requests, payments and uploads. No records were
  imported or seeded. It is the shared testing database.
- Local, Vercel Development and Vercel Preview each have distinct credentials
  for that database. Each pooled and direct connection returned 31 migrations
  and zero users. The benchmark branch overrides use the preview credential.
- Local `.env`, `.env.local` and `.env.docker` use Postgres mode, pooled
  `PG_DATABASE_URL` and a matching direct `DIRECT_URL` and `DATABASE_URL`.
  The app returned zero users, requests and payments. `prisma migrate status`
  reported the schema current. All nine database configuration tests passed.
- Neither a new preview nor an environment update revokes credentials embedded
  in older deployments. Inventory and retire obsolete previews before live use.
  Do not revoke demo credentials until every remaining consumer is identified.
- The earlier `6a6edf85` preview still reported `READY` with the old database
  variable. Project access protection excludes custom domains. Production and
  preview still share the Resend API key, UploadThing token and Xendit webhook
  token. Database separation alone does not isolate those services.
- The [rebuilt preview](https://one-click-credentials-rf7ap4jqv-julesuuus-projects.vercel.app)
  of `6a6edf85` reached `READY` with `DATABASE_MODE`, `PG_DATABASE_URL` and
  `DIRECT_URL`, without the shared `DATABASE_URL`. This verifies deployment
  configuration. The signed-in check initially failed; the preview fix is verified below.

### Shared testing database rehearsal · 28 December

Seeded one registrar, two students, six document types and five open weekdays.
All addresses use the reserved `.test` namespace. Passwords are unique and
stored outside the repository. No superadmin or production records were copied.

The local rehearsal used the application's Better Auth password sign-in and
database-backed sessions. A temporary harness supplied request headers and
stubbed Next.js cache invalidation. Outbound mail, uploads and Xendit were
disabled. This exercised server actions, not browser controls.

- The student submitted a ₱150 Certificate of Grades request and booked PM pickup.
  A second student saw no requests. The first student could not read the admin record.
- The registrar located the claim by reference and progressed it through
  Processing and Ready. Release before payment and a second cash confirmation
  were refused. A single registrar-attributed paid event was recorded.
- The student saw a completed request and completed pickup. Five in-app notices
  included exactly one completion notice. After sign-out, no sessions remained.
- The protected preview's session endpoint responded, but Better Auth rejected
  sign-in from the preview's own origin with `403 INVALID_ORIGIN`. No preview
  workflow passed on that build. The temporary Vercel automation access token was revoked.

### Preview sign-in retest · 28 December

The [preview fix](https://one-click-credentials-bwhcyjyco-julesuuus-projects.vercel.app)
on `fix/preview-auth-origin` passed HTTPS sign-in, session lookup and sign-out
for the registrar and both synthetic students. The registrar request list and
the requesting student's Transactions page showed the completed test reference.
The second student's Transactions page did not. All three pages returned HTTP
200. Temporary automation access was revoked. This was an HTTP test of the
deployment URL, not an interactive browser or Google OAuth test. The branch
alias was covered by automated origin tests only.

### Isolation order for future changes

1. Confirm the registrar's intended production resource and retain its current
   connection. Check recovery coverage before changing any credentials.
2. Use an isolated, synthetic-only database for development and previews.
   Give each environment its own credentials and matching direct migration
   connection. Verify the benchmark branch separately before removing overrides.
3. Replace the shared variable with scoped settings, redeploy and verify the
   database identities. Retire old credentials only after checking consumers,
   including old previews and rollback deployments. Keep test callbacks,
   uploads and outbound email separate before enabling staging writes.

**Pass:** production is explicitly identified, its migration target matches
its runtime database, and no non-production process has write access to it.
Each migration job targets its intended environment. Mark unused jobs `N/A`
with a reason. Record the reviewer, date and private evidence reference.

**Hold:** if any target is unknown, shared with production or mismatched,
pause affected writes and escalate to the operator. Before moving data or
changing bindings, verify a [recoverable backup](database-recovery.md), agree
on rollback and reconcile pending payments. Repeat the checks after deployment.

## 2. Contact email privacy

Request, appointment and payment emails use only the verified account address.
Onboarding and profile edits ignore submitted `contactEmail` values. Existing
values remain in the database. Students can view their account email in their
profile and manage it under Security if they have a password.

Disposable PostgreSQL tests used a different legacy address and checked the
recipient for request submission, status changes, booking and payment. Offline
tests also confirmed that unverified accounts receive no status or refund
email while the in-app notices are saved. Live delivery remains to be checked.

## 3. Notification logs

The [notification mailer](../src/lib/email.ts) uses fixed messages for missing
configuration, provider rejection, provider unavailability and submission
exceptions. Offline tests check the full log arguments and returned failure
reasons, including simulated errors containing an address and token.
This change applies to future application logs. It leaves historical logs
and provider retention settings unchanged.

## 4. Appointment consistency

Disposable PostgreSQL tests reproduced both booking and rescheduling on a
date the registrar had just closed. Both actions now check the target date
under a shared row lock inside the write transaction. If closure commits
first, the action leaves existing appointments untouched and sends no notice
or email. If the booking locks the date first, closure waits for it to finish.
Closing a date preserves confirmed pickups. Slot capacity remains out of scope.

## 5. Remaining audit work

| Priority | Finding | Acceptance check |
| --- | --- | --- |
| 5. Recovery and sign-off | The demo restore matched database rows and the referenced file. Recovery limits and operational approval remain open. | Verify the next scheduled backup, time recovery, confirm alert receipt and record registrar approval against the [release gates](production-readiness.md#release-gates). |

## Thesis demo decision · 29 December 2026

**Proceed with synthetic records and Xendit Test Mode.** Keep `3f5e85d00f`
as the presentation candidate. Defer feature work and retest any necessary
fixes. Real school use remains on hold pending the release gates above.

- **Deployment and access:** Vercel reported `READY` for `oneclickapp.online`
  at the candidate SHA. Anonymous `/admin` returned 307 to sign-in with
  `no-store`, HSTS and framing denied. Both full and production-only npm
  audits reported zero known advisories. These are focused checks; the
  multi-role session and file-access exercises remain outstanding.
- **Database and payments:** [CI](https://github.com/julesuuu/OneClickCredentials/actions/runs/52299821403)
  passed 25 database tests after 31 clean migrations, including competing
  confirmations, late success after retry, amount mismatch, rollback,
  persisted permissions and student isolation. The [hosted rehearsal](thesis-demo-checklist.md)
  confirmed automatic sandbox settlement and simulated release. No live
  database migration or write was performed during this audit.
- **Performance:** The hour sampled around 01:58 Manila time included 951
  production requests, zero 5xx, one auth 401 and one 404. Sign-in returned
  200 in 0.33 seconds. `/api/auth/ok` took 5.41 seconds initially and
  0.10–0.27 seconds on three repeats. The cause of the slow response is
  unknown. Open both dashboards before presenting and keep Requests handy.
  These timings do not establish capacity under load.
- **Recovery:** The earlier isolated restore matched 544 rows across 19
  tables and one referenced 46,484-byte file by SHA-256. The latest
  successful manual run at audit time had two unexpired artifacts with
  seven-day retention. It preceded the hosted rehearsal. Confirm a newer
  successful run before relying on recovery of the completed request.
  The failure drill created an issue; human receipt still needs confirmation.
- **Presentation limits:** Use the in-app feed if email is delayed or
  filtered. Recheck Android and the payment confirmation screen at the
  next planned rehearsal. See the [final checklist](final-readiness-checklist.md).

## Evidence and remaining limits

The local review passed 1,101 offline tests, lint, TypeScript and Prisma schema
validation. [CI](https://github.com/julesuuu/OneClickCredentials/actions/runs/52225732817)
passed 23 database tests after clean migrations. These cover persisted roles,
record ownership, duplicate settlement, cancellation and booking safeguards.
Independent signed-in sessions and real file delivery still need the
[staging checks](records-verification.md). Track iCloud rejections and Junk
placement separately in the [final checklist](final-readiness-checklist.md).
