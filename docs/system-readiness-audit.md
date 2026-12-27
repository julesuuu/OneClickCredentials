# OneClickCredentials system readiness audit

**27 December 2026 · `1195b49` · Local review complete · Staging evidence pending**

[Specification](superpowers/specs/2026-12-27-system-readiness-design.md) ·
[Verification plan and release checklist](superpowers/plans/2026-12-27-system-readiness.md)

**27 December update:** [UI and accessibility](accessibility-verification.md) ·
[Production readiness decision](production-readiness.md) ·
[Prioritized remediation plan](remediation-plan.md)

The local reviews are complete. Hold live-use approval until the deployed
database and managed recovery are confirmed and the staging workflows pass.
The remediation plan supersedes the initial priority estimates below.

## Recommendation

The [payment rehearsal](payment-recovery-verification.md) passed seven database
scenarios, including a failed commit followed by concurrent reconciliation.
Before release, verify automatic webhook delivery and the browser return against
the deployed candidate. The [records and pickup rehearsal](records-verification.md)
also passed locally. The [database recovery drill](database-recovery.md)
verified the upgrade and both restores. A7 still needs operational sign-off,
including a timed staging recovery and an acknowledged alert.

The [notification rehearsal](notification-verification.md) confirmed that
request updates survive mail failure. The registrar dialog drops the send
result. Prioritize clear feedback for failed sends before relying on email
for pickup coordination.

The [performance baseline](performance-baseline.md) found that all four
measured routes met the proposed local p95 target. A temporary queue index
eliminated a 50,000-row scan. Whole-page gains varied across runs. Retest
under representative staging load before changing the schema.

## Reproducible local baseline

Node 24.22.3, Next.js 16.5.3 (Turbopack), Vitest 4.1.12, installed dependencies.
Run from the repository root with the local build configuration.

| Command | Result |
| --- | --- |
| `npm test` | 1,076 passed in 83 files; 6.58 s on this run |
| `npm run lint` | Passed |
| `npx --no-install tsc --noEmit --incremental false` | No diagnostics |
| `npx --no-install prisma validate` | Schema valid |
| `npm run build` | Passed; static generation reached 65/65 |

The build used local environment files. Schema validation checks the model;
database migration history and deployed state require a separate rehearsal.
The initial review sampled source, tests and tracked files. It did not exercise a live
browser journey, external services, production telemetry or backup infrastructure.
Security coverage is limited to documented controls and existing tests.

## Architecture and workflow evidence

Paths and line numbers refer to the revision above. `admin/` below abbreviates
`src/app/(admin)/admin/`.

| Area | Observed behavior | Remaining evidence |
| --- | --- | --- |
| Accounts and privacy | `src/lib/account-authorization.ts:6–37` requires a fresh session, checks the managing role and limits account visibility. `src/app/api/uploadthing/core.test.ts:52–66` exercises revoked and banned accounts and profile ownership. | A1: confirm the role matrix, student privacy and staff attribution with synthetic accounts. |
| Request creation | `src/lib/request-confirmation.ts:269–308` locks the profile, checks replay and looks for active document overlap inside a transaction. `prisma/schema.prisma:161,190` defines a unique submit token and unique request/document pair. | A2: exercise simultaneous confirmations with independent connections. |
| Registrar decisions | `admin/requests/actions.ts:208–267` checks revision, next action and payment, then conditionally updates the row and creates the notice in one transaction. `actions.test.ts:86–121,216–239` covers stale data, email failure and duplicate decisions. | A2/A4: compare both staff views after a race and confirm release is recorded once. |
| Online payment | `src/app/api/xendit/webhook/route.ts:15–75` verifies the callback and fetches provider state. `src/lib/checkout-attempts.ts:478–521` shares reconciliation with the return page, retries a qualifying unique conflict once and sends notices after commit. | A3: reconcile provider and database history following delayed delivery or interrupted persistence. |
| Recovery | `src/lib/checkout-attempts.test.ts:231–321` covers timeouts, competing launches, cancellation, duplicate callbacks and currency mismatch. The [recovery spec](superpowers/specs/2026-12-22-checkout-recovery-design.md) requires provider confirmation before manual release. | A3: rehearse registrar escalation for an uncertain attempt. |
| Appointments | `src/lib/appointment-rules.ts:132–201` defines the Manila booking window and permits paid or pending cash bookings subject to request and appointment state. | A4: verify rollover, rescheduling, no-show and cash collection. |
| Notifications | `admin/notification-email.ts:5–11` schedules mail with Next.js `after`. The request action stores the in-app notice transactionally. Scheduling alone provides no delivery receipt. | A5: demonstrate how staff recognize and handle missed mail. |

### Confirmed maintenance findings

1. **The lifecycle guide understates server checks.** The [actor table and
   following paragraph](diagrams/request-lifecycle.md#who-can-do-what) describe
   progress as UI-only. `admin/requests/actions.ts:215–222` checks
   `requestNextAction` on the server. The guide's source list also places
   `Payment` at line 219; the current schema starts it at 202. Update the guide
   against the action and prefer symbol names for references.
2. **Vitest reports a future configuration compatibility issue.** Vite warns
   about ESM syntax in `vitest.config.ts` loaded as CommonJS. Resolve the module
   format in a focused tooling change before upgrading Vite. Preserve test discovery.

### Performance and user experience

The following observations are from the initial review. See the
[production build measurements](performance-baseline.md) for the subsequent
browser, HTTP and PostgreSQL experiments.

The production landing HTML references **19 distinct local scripts, 265,971
bytes combined** when each is compressed separately with gzip level 9. This
includes framework scripts. The [December 21 plan](superpowers/plans/2026-12-21-performance.md)
excluded bootstrap code from its 258,015-byte baseline. Comparing those numbers
would mix definitions. This estimate excludes deferred imports and network overhead.

Reproduce after `npm run build`:

```sh
python3 - <<'PY'
import gzip, re
from pathlib import Path
root = Path(".next")
html = (root / "server/app/index.html").read_text()
scripts = set(re.findall(r'<script[^>]+src="/_next/([^"?]+\.js)', html))
assert scripts, "Check whether Next.js changed its HTML output"
print(len(scripts), sum(len(gzip.compress((root / s).read_bytes(), compresslevel=9))
                        for s in scripts))
PY
```

The notification bell (`src/components/notifications/notification-bell.tsx:27–35`)
requests a refresh every 30 seconds. `src/app/api/notifications/route.ts:15–25`
counts unread items for one profile and fetches up to 20 rows for the expanded
feed. Prisma declares separate profile and read-state indexes at
`prisma/schema.prisma:289–290`. Measure count and ordered feed queries separately
at realistic volume before considering a composite index. No latency regression
or slow query has been established.

The bell retains the count while switching modes. Verify the visible loading,
empty and error states, focus order and small-screen usability in A6. The build
provides no field Web Vitals or accessibility results.

### Test and operations coverage

`npm test` runs Vitest. The package scripts and tracked filenames reviewed did
not identify a Playwright/Cypress suite, GitHub Actions workflow or dedicated
backup/restore runbook. External automation may exist. Obtain links or run
evidence before duplicating those systems. No restore time, data loss window
or production alert delivery was verified.

## Prioritized follow-up

Priority indicates when to verify or fix an item. **P0 entries are open release
checks**, not confirmed incidents. Estimates are engineer time assuming a ready
staging environment; they exclude fixes discovered during rehearsal.

| Priority | Work and impact | Estimate | Close when |
| --- | --- | --- | --- |
| P0 | Checkout reconciliation and interrupted writes: avoid uncertain settlement or duplicate payment | 1–2 days | A3 matches provider and local records |
| P0 | Account separation, concurrent decisions and pickup: protect records and release accuracy | 1–2 days | A1, A2 and A4 pass |
| P0 | Migration, restore and alert drill: establish recoverability | 1 day | A7 has measured recovery and an owner |
| P1 | Mail failure and support procedure: students can still track progress | Half day | A5 passes |
| P1 | Mobile, accessibility and performance baseline: identify user-facing delays | 1 day | A6 captures repeatable measurements |
| P2 | Correct lifecycle documentation and clarify test configuration | Half day | Guide matches server rules; warning gone with unchanged test discovery |

After review, automate the repeatable staging cases, fix confirmed failures in
separate changes, then compare any optimization against the same workload.
