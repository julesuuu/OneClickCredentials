# Production build performance baseline

**27 December 2026 · `c164feb` · A6 local measurements**

All four routes met the proposed 500 ms p95 investigation threshold in the
local workload. The clearest scaling issue was the first page of the registrar
request queue. Its default sort scanned 50,000 rows to return 11. A temporary
index removed that scan. HTTP gains varied across runs, so repeat the test
against staging before shipping a migration.

## Workload and method

- Next.js 16.5.3 production build, Node 24.22.3, headless Chromium 159,
  local PostgreSQL 17.12, direct adapter with a four-connection pool.
  Used ordinary email sign-in with synthetic verified student and registrar
  accounts. No live school records, payments or external mail.
- Migrated an empty database. Seeded 1,000 students with complete profiles,
  10 document types, 50,000 single-item requests and 50,000 cash payments.
  Each student had 50 requests. Status distribution: 45,000 completed,
  2,000 processing, 1,000 ready and 2,000 pending. There were 2,000 pending
  payments. Each student had 250 notifications including 25 unread. Ran
  `ANALYZE` before testing. No appointment or checkout history was seeded.
- The server and database shared a machine. Excludes WAN latency, a hosted
  connection pool, cold server starts and representative multi-user traffic.
  The audit scripts, database and experimental indexes were temporary.

## HTTP results

Five warm-ups per route, followed by 25 batches of four concurrent GETs,
reusing one role-appropriate session per route. Timings include reading the
entire response body. Percentiles use the nearest rank. Checks required HTTP
200 and expected content, including unread count, feed size or page text.

| Route | Median | p95 | Maximum | Failed checks |
| --- | ---: | ---: | ---: | ---: |
| `/api/notifications?countOnly=1` | 14.0 ms | 20.9 ms | 25.4 ms | 0/100 |
| `/api/notifications` | 12.7 ms | 16.6 ms | 19.6 ms | 0/100 |
| `/dashboard` | 33.8 ms | 39.0 ms | 39.7 ms | 0/100 |
| `/admin/requests` | 51.5 ms | 63.2 ms | 64.9 ms | 0/100 |

The last two are streamed HTML pages. Measuring the queue page includes
authorization, sidebar counts, related records and rendering. The app loads
the queue through a server action and server-side prefetch. The count and
feed ran in separate batches; the small timing difference alone cannot
establish which is faster.

## Desktop browser

At 1280 × 800, alternate five browser-cache clears with five warm navigations
per page. Each pair starts with a full navigation. Observe the first 1.6 s
or through the load event if later. Values below are medians. TTFB is time
to first byte. LCP is largest contentful paint. Transfer totals include
the document and browser-recorded resource transfers, including prefetches.

| Route | Cold / warm TTFB | Cold / warm LCP | Cold / warm bytes | Cold JS transfer | Cold resource entries incl. document |
| --- | ---: | ---: | ---: | ---: | ---: |
| `/` | 4.1 / 2.8 ms | 68 / 60 ms | 371,596 / 12,129 | 236,900 B | 35 |
| `/dashboard` | 16.4 / 16.5 ms | 64 / 84 ms | 478,332 / 29,336 | 340,357 B | 51 |
| `/admin/requests` | 16.5 / 17.2 ms | 84 / 88 ms | 487,277 / 32,066 | 330,932 B | 53 |

No layout shifts or long tasks were recorded in those 30 desktop samples.
Warm loads consistently transferred fewer bytes. The small sample and display
frame timing limit interpretation of differences in paint times.

The [static landing script measurement](system-readiness-audit.md#performance-and-user-experience)
reproduced 19 scripts and 265,971 gzip bytes. Browser transfer sizes reflect
negotiated encoding, headers and runtime requests. Keep these baselines separate.

## Mobile simulation

Five cold navigations per route in Chromium with a 375 × 812 viewport, device
scale factor 2, 4× CPU slowdown, 100 ms latency, 4 Mbps down and 1 Mbps up.
Observed the first four seconds. All 15 runs recorded zero layout shift.

| Route | Median LCP | LCP range | Runs with long tasks | Median total long-task time |
| --- | ---: | ---: | ---: | ---: |
| `/` | 576 ms | 564–588 ms | 5/5 | 255 ms |
| `/dashboard` | 528 ms | 512–848 ms | 1/5 | 0 ms |
| `/admin/requests` | 548 ms | 548–600 ms | 2/5 | 0 ms |

The landing page consistently spent 188–263 ms in tasks lasting at least
50 ms each. This is the sum of full task durations, not total blocking time.
Capture a main-thread trace while tapping the menu and request link during
startup to identify the work before changing the bundle. One dashboard run
recorded 428 ms of long tasks. Check that outlier on physical hardware.
No interactions were measured here, so these samples cannot establish INP.

### Request review

- The dashboard made one session read, one notification request and one
  UploadThing request in each observation window. Check whether photo upload
  configuration can wait until editing begins. Measure first interaction
  latency before deferring any code.
- The queue showed one session read and no additional queue fetch during
  initial hydration. Six navigation destinations each appeared twice with
  `_rsc` parameters and different payload sizes in the inspected trace. These
  are consistent with Next.js route prefetching. Do not count matching paths
  as duplicate business reads without comparing requested segments.
- Vercel Analytics and Speed Insights scripts returned HTTP errors locally
  on all three pages. Verify both on Vercel before using field data. Local
  resource counts include those attempts.

## PostgreSQL experiment

The default filters in `src/app/(admin)/admin/requests/queue-filters.ts` select
newest first. `getRequestPage` in `requests/actions.ts` sorts by timestamp and
ID. `pageWindow` requests one extra row to determine whether another page exists.
The observed SQL has this shape:

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, "referenceNumber", status, "totalPrice", "createdAt", "userId"
FROM "documentRequest"
ORDER BY "createdAt" DESC, id DESC
LIMIT 11;
```

Repeated the query 20 times after one warm-up per configuration. All three
configurations returned the same ordered rows.

| Configuration | Plan | Shared buffer hits on warm-up | Median | p95 |
| --- | --- | ---: | ---: | ---: |
| Existing schema | Sequential scan and sort | 615 | 14.556 ms | 14.964 ms |
| B-tree on `documentRequest(createdAt, id)` | Backward index scan | 3 | 0.013 ms | 0.014 ms |
| Index removed | Sequential scan and sort | 615 | 14.782 ms | 15.051 ms |

The additional index occupied 1,589,248 bytes. Separate application SQL
timings confirmed the ordered read used 0.019–0.036 ms with it. The admin
layout also counts pending requests and payments on each render
(`src/app/(admin)/admin/layout.tsx:28–33`). Two status indexes were tested
alongside the sort index to estimate their combined effect.

### Whole queue page: p95 in milliseconds

Each cell below represents 100 successful requests following five warm-ups.
The first series ran existing → sort → existing. The second ran sort →
sort plus status → existing, testing concurrency one then four at each step.

| Experiment | Existing | Sort only | Sort plus one `status` index on each of `documentRequest` and `payment` | Existing after removal |
| --- | ---: | ---: | ---: | ---: |
| First series, four concurrent | 63.2 | 63.9 | — | 57.3 |
| Second series, sequential | — | 18.1 | 16.0 | 25.0 |
| Second series, four concurrent | — | 49.5 | 44.9 | 51.9 |

The sort index has a clear query-level benefit. Its first HTTP result was
slightly slower than baseline. The second series suggests a possible improvement
from all three indexes, but run order and warm-up effects remain plausible.
No write overhead was measured. No index was added to the project.

The unread count combined the profile and read-state indexes. The feed fetched
250 rows for one profile and sorted the newest 20. Single `EXPLAIN ANALYZE`
samples took 0.656 ms and 1.256 ms respectively. These results do not justify
changing polling or adding notification indexes at this volume.

## Next decisions

1. Repeat the queue experiment with realistic data distribution, independent
   sessions, writes, search, status filters and deep pages on the deployment's
   connection mode. Verify both ordering and latency. Start with the sort
   index alone; measure index maintenance cost before selecting a migration.
2. Measure a student opening the bell and a registrar changing a status,
   including a delayed mail response. Record interaction latency and the time
   until the UI confirms the update. See [A5 results](notification-verification.md).
3. Collect field p75 LCP, INP and CLS by device class. Keep the
   [staging checklist](superpowers/plans/2026-12-27-system-readiness.md) open
   for real network conditions, keyboard use and accessibility.
