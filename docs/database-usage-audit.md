# Database usage audit · 29 December 2026

The backup connection reported `planLimitReached`. This confirms the limit
was reached, but the available evidence does not identify which workloads
consumed the monthly allowance. The estimates below use a 200,000-operation
budget. No hosted database, payment provider or mail service was used in
these measurements.

## Local measurements

At `070f21f`, an isolated copy ran Next.js in development mode with webpack,
the direct PostgreSQL adapter and a disposable PostgreSQL 17 container.
All 31 migrations, the seed and the demo states ran locally. The test used
synthetic email/password sessions and full HTTP GETs, one at a time.

For each request, reset `pg_stat_statements` **only in the disposable
database**, read the full response and sum top-level `calls` excluding the
measurement queries. Each baseline route below returned 200 and had the
same count on two passes. These counts exclude browser hydration, prefetch,
focus events, client-side navigation and mutations. Data distribution,
session renewal and the hosted adapter can change them.

| Authenticated GET | SQL statements |
| --- | ---: |
| Notification badge (`countOnly=1`) | 5 |
| Notification feed | 6 |
| Student dashboard | 7 |
| Transactions | 6 |
| New request form | 8 |
| Registrar dashboard | 114 |
| Registrar requests | 13 |
| Registrar payments | 14 |
| Registrar appointments | 6 |

[Prisma counts SQL statements](https://www.prisma.io/blog/operations-based-billing#what-is-an-operation),
including transaction control and failed statements. Local PostgreSQL counters
are estimates of successful work, not the provider's billing ledger.

## Where the calls came from before optimization

**Student notifications.** The [bell](../src/components/notifications/notification-bell.tsx)
queries every 30 seconds while visible. The default TanStack Query settings
pause interval polling in hidden tabs. The closed bell reads a session, a
user, the current role and ban state, the student profile and the unread count.
Opening the feed adds a list query. Switching modes discards the old query
immediately (`gcTime: 0`); focus, invalidation and retries can add requests.

- A closed bell costs about 120 × 5 = **600 statements per visible hour**;
  an open feed costs about 720. Two visible student windows at eight hours
  per day for 22 days would use about 211,200 statements from badge polling
  alone. This scenario illustrates scale; actual tab-hours are unknown.
- A student loading Dashboard, Transactions and New Request once each plus
  20 badge polls over ten minutes would use about **121 statements** before
  initial badge load, sign-in, submission, payment or booking.

**Registrar.** No recurring dashboard refresh timer was found. The
[work queue](../src/app/(admin)/admin/dashboard-work-data.ts) makes 22
Prisma reads in one consistent snapshot: five slot aggregates, three pickup
windows, two totals and six pairs of counts and request windows. Nested
relations, activity, metrics, layout and authentication contribute to the
114 statements for the full page. One visit to all four registrar pages
above costs about **147 statements**. Ten dashboard loads per day for
30 days would cost about 34,200.

**Authentication.** The render helpers already share guard calls within a
render. The [fresh guard](../src/lib/auth-guards.ts) bypasses cookie caching
and reads persisted permissions. Repeated `/api/auth/get-session` calls
with a warm cookie still used five statements in the sample, including
database-backed rate limiting. Better Auth's client defaults to focus
refresh with no periodic session timer. Keep revocation, ban checks and
rate limits intact.

**Backup.** A local custom-format `pg_dump` of the public schema recorded
88 statements, including 19 `COPY` calls. At that rate 30 dumps would use
about 2,640 operations. The failed hosted dump is evidence of the quota
block; it does not establish that backups caused it.

## Changes and follow-up

1. The closed bell now polls every 120 seconds. Opening the feed still
   triggers a fetch, focus refresh remains enabled and the open feed polls
   every 30 seconds. This projects about 150 statements per visible hour
   with the bell closed (75% less), with up to two minutes of badge delay
   under normal conditions.
2. In the disposable copy only, enabling Prisma 7.10.1's `relationJoins`
   preview and regenerating the client reduced `/admin` from 114 to 37
   statements twice (68% fewer). All 248 non-empty HTML text fragments
   outside scripts and styles matched the baseline. Requests dropped from
   13 to 7; student dashboard, transactions and badge counts were unchanged.
   The implementation enables this preview across the generated client,
   retaining the consistent snapshot. No database migration is required.
   Regenerate the client after pulling the change. The local database
   suite covers empty and populated pickup previews, student isolation,
   payment and booking behaviour. Retest hosted latency and ordered records
   before presentation. To roll back joins, remove the generator flag and
   regenerate the client.
3. After access returns, check the workspace usage meter before and after
   separate, timed student and registrar sessions. Account for other
   databases, local development, previews, scripts and backup jobs sharing
   the allowance. Record aggregate route counts and usage deltas only.
   Backups are on standby. When resuming, re-enable the private workflow,
   verify a fresh encrypted database and file pair and test isolated recovery.
