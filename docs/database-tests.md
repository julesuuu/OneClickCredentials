# Database regression tests

Run `npm run test:db` to check transactions against a fresh PostgreSQL
cluster. The usual `npm test` command stays offline.

## Requirements

- Use a non-root account on Linux or macOS with `initdb` and `pg_ctl`
from the same PostgreSQL installation. Verified on Linux with PostgreSQL 16.16 and 17.12.
- Install project dependencies and generate the client with `npx prisma generate`.
- Put the PostgreSQL binaries on `PATH`, or set `PG_BIN` to their directory:

```sh
PG_BIN=/usr/lib/postgresql/17/bin npm run test:db
```

No database URL or provider credentials are required. The setup creates
a private temporary directory, starts PostgreSQL with TCP disabled, and
runs `prisma migrate deploy` over a Unix socket. The application uses the
same socket. Each run starts with empty tables. Vitest stops the server
and removes the temporary directory on teardown.

## Student request browser tests

The [Playwright suite](../tests/e2e/student-request.spec.ts) uses the same
PostgreSQL prerequisites. Stop any Next.js development server in this checkout
first, since the test server needs its own `.next/dev` lock. Install the
Chromium headless shell once per Playwright version, then run the suite:

```sh
npx playwright install chromium --only-shell
npm run test:e2e
```

Playwright starts Next.js on a random loopback port and provisions a separate
temporary cluster. Each test gets a new browser context and synthetic student.
Better Auth's test helpers create the session in the test runner. The app runs
its normal account and profile checks. The test server captures receipt attempts
and simulates Xendit, and the browser blocks external requests. The server
removes the cluster and captured mail when Playwright shuts it down.

Use `npm run test:e2e -- --project=narrow` for the small viewport or
`npm run test:e2e -- --repeat-each=2` to run both projects twice. Keep one
worker because the fee-change test temporarily updates a shared catalog price.
Failed runs save traces in `test-results/`. Keep traces private: they can
include test session cookies and request details.

## GitHub Actions

The [Readiness workflow](../.github/workflows/readiness.yml) runs on pull
requests targeting `main` and pushes to `main`. After merging the workflow,
it can also be started manually from Actions. The job uses Node.js 24 and
the PostgreSQL binaries bundled with the Ubuntu 24.04 runner. It installs
locked dependencies, runs lint, generates Next.js route types, checks
TypeScript, runs the offline and database suites and builds the production
application. The browser suite runs separately.

No repository secrets are required. The build uses a temporary auth secret
and a loopback URL with no database listening. The job never deploys.

## Coverage

The [suite](../tests/database/readiness.test.ts) runs the application
actions and payment logic against real database constraints and row locks.
It supplies synthetic sessions at the authentication provider boundary.
The application guards read roles and profiles from PostgreSQL. Email and
Next.js cache invalidation are stubbed. Payment reconciliation receives
synthetic provider data.

| Scenario | Expected result |
| --- | --- |
| Registrar closes a date while a booking or reschedule waits for the request lock | No booking change, notice or email. After reopening, a retry succeeds with one notice. |
| Stale admin role in the session | The stored student role blocks registrar lookup and status changes; a registrar cannot use student cancellation |
| Another student’s records | No request or notice in their feed, no cancellation of the other student’s request or pickup, and no read receipt on the other student’s notice |
| Concurrent confirmations, stale prices and unavailable documents | One request, payment and receipt attempt; stale prices require review and unavailable or overlapping selections are rejected |
| Active checkout or paid request | Neither student cancellation nor registrar rejection succeeds |
| Cancel an unpaid request with a scheduled pickup | Cancel the booking first; stale and repeated cancellations fail, with one payment cancellation event and one request notice |
| Unpaid cash request without pickup in Processing or Ready | Student cancellation fails; request and payment remain unchanged, with no cancellation event or notice |
| Reject an unpaid request with a booking | A reason is required; cancel payment and booking, save the reason and notify the student |
| Webhook and return page confirm the same checkout concurrently | One paid event, notice and email attempt; both callers see paid |
| Pool occupied for 2.5 seconds | Webhook waits for a connection, settles once and agrees with the return page |
| Pool occupied for 5.6 seconds | Reconciliation fails cleanly; redelivery after capacity returns settles once |
| Expiry followed by a retry and late success | One failure notice, one review event and no payment applied to the replacement |
| Checkout amount differs from the local price | Review event; no settlement or cash override |
| Two concurrent cash confirmations | One winning transition, one event and one notice |
| Event insert fails after the payment update | No partial update, notice or send; retry succeeds |
| Book PM, then try to book AM again | Original date and PM remain linked to the request; one notice |
| Close a date, keep pickups, then cancel them | One history entry per cancelled pickup, even when several share a student notification. Stale reviews, retries and reschedules add no entries. |
| Rebook a paid request twice | Both original sessions remain in registrar history, newest first. An older student confirmation cannot cancel the replacement. Both QR codes resolve to the same request. |
| Concurrent registrar cancellations or failed history insert | Only one cancellation can win. An insert failure rolls back the booking change, request link and notice. |
| Staff-assisted cancellation | History identifies the verified operator and survives staff account deletion. Deleting the request removes its pickup history. Student responses exclude history and internal notes. |
| Reject or refund a request with a pickup | Only a scheduled pickup creates a cancellation entry. A no-show stays separate. |
| Email times out after a registrar update | Status and notice persist; repeating the update sends nothing |
| Processing and rejection from the same Pending record | Only one decision commits in either order or in parallel. Rejection after a fresh review of Processing remains available. |
| Early release from Requests, Appointments or both concurrently | Ready and Paid required. A new, cancelled, rescheduled or replaced pickup blocks stale release. Fresh release retains the date and sends one completion notice and email attempt. |
| Release without a booking or after a cancellation or no-show | No new booking; previous pickup history preserved |

These tests do not exercise browser input, live authentication, provider
delivery or webhook verification. Keep those checks in the
[release checklist](production-readiness.md#release-gates).
