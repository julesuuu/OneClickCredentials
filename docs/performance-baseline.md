# Production build performance baseline

**31 December 2026:** [Full application measurements](#31-december-2026-final-measurements)
and [student dashboard retest](#student-dashboard-retest).
With 50,000 requests and matching pickups, the registrar dashboard and
unfiltered queue exceeded the local 500 ms p95 investigation threshold.
The earlier tests below used a different build and workload.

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

## Queue index follow-up · `b7d7d71`

The sort index consistently improved the default registrar queue and page
1,000 at both 50,000 and 100,000 synthetic requests. Search remained the
slowest case and showed no consistent gain. Keep the index as a staging
candidate; this experiment did not use the hosted database or its
connection path.

The same Next.js 16.5.3 production build and disposable PostgreSQL 17.12
database ran on one machine with the four-connection direct adapter.
The 100,000-request fixture had 2,000 students, tied timestamps, one item
and one payment per request, and an 82% completed / 8% processing / 6% ready /
4% pending status mix. The 50,000-request run kept every other request,
preserving the status mix. These volumes test scaling; the status mix and
traffic are synthetic.

At each volume, eight balanced rounds compared the existing schema with
the same temporary B-tree on `documentRequest(createdAt, id)`. Each round
used four independently signed-in registrar sessions, four concurrent GETs
per batch, and two warm-up batches per route variant. The benchmark checked
HTTP 200 and the expected ten request references in order. The timed reads
used full response bodies. Batches of 100 committed request inserts were
interleaved between read batches and timed separately.

| Case | 50k median, no index → index | 50k p95, no index → index | 100k median, no index → index | 100k p95, no index → index |
| --- | ---: | ---: | ---: | ---: |
| Default queue | 44.8 → 40.5 ms | 55.1 → 47.7 ms | 58.9 → 46.1 ms | 70.7 → 53.0 ms |
| Pending filter | 42.6 → 40.5 ms | 51.6 → 47.2 ms | 51.9 → 46.7 ms | 59.3 → 53.6 ms |
| Student-name search | 140.4 → 139.1 ms | 155.3 → 156.1 ms | 186.7 → 193.0 ms | 227.9 → 232.3 ms |
| Page 1,000 | 50.1 → 41.0 ms | 62.0 → 45.4 ms | 68.7 → 47.6 ms | 86.6 → 58.0 ms |
| 100 request inserts | 1.76 → 1.93 ms | 2.12 → 2.14 ms | 1.81 → 1.97 ms | 2.37 → 2.57 ms |

Each table cell summarizes 192 page responses or 48 insert batches per
configuration. All 3,072 measured page responses passed the status and
ordering checks. At 100,000 requests, the isolated sort changed from a
parallel scan and sort (19.3–19.8 ms, up to 1,409 shared buffer hits) to a
backward index scan (0.013–0.025 ms, four shared buffer hits). The index
occupied about 3.1–3.2 MiB at that volume. No migration was added.

These runs establish the index's local page-level benefit. A staging check
still needs to measure the hosted connection path and overlapping user reads
and writes. The insert timings cover request rows only, rather than complete
submissions with items and payments.

## Next decisions

1. Confirm the queue gains on an isolated staging deployment using its
   actual database connection mode and overlapping reads and submissions.
   The local results support testing the sort index alone. Evaluate slow
   search separately if it shows up in registrar traffic.
2. Measure a student opening the bell and a registrar changing a status,
   including a delayed mail response. Record interaction latency and the time
   until the UI confirms the update. See [A5 results](notification-verification.md).
3. Collect field p75 LCP, INP and CLS by device class. Keep the
   [staging checklist](superpowers/plans/2026-12-27-system-readiness.md) open
   for real network conditions, keyboard use and accessibility.

## 31 December 2026 final measurements

**`088ff6e` · local production build.** The default registrar queue sent
its first byte in 56 ms at p95 but took **892 ms** to deliver the full page
at 50,000 requests. The registrar dashboard took **2.96 s** at p95.
For the [thesis demo](thesis-demo-checklist.md), open both views before
presenting. Wait for **Needs attention** and **Today’s pickups**. If the
queue is slow, search directly by the request reference.

### Workload

- Next.js 16.5.3, Node 24.22.3 and PostgreSQL 17.12 on one machine.
  `next start` on loopback, direct adapter, four connections, private Unix
  socket. Fresh migrations and synthetic data only. No hosted load tests.
- Started with 10 students, then expanded to 1,000. Each had a completed
  profile, 50 single-item requests, matching cash payments and pickups,
  and 250 notifications (25 unread). Ten document types. Per student, 45
  requests were Completed and Paid, two Pending, two Processing and one
  Ready. The five active requests had pending cash and scheduled pickups.
  The large run included 356 pickups scheduled for the test day. Ran
  `ANALYZE` after each load. No online attempts or cancellation history.
- Five warm-ups per route, then 25 batches of four simultaneous GETs,
  alternating two signed-in accounts per role. Each response had to return
  200, private and no-store cache directives, and the expected data, including
  ordered references, student-specific notifications or the dashboard cards
  and scheduled total. Checked streamed responses for errors. Timings cover
  the full body, with nearest-rank percentiles. These samples measure warm
  reads; they do not establish production capacity.

### Full response times

All 2,300 timed reads in the two per-route runs passed the content checks.
Each cell shows **median / p95 in milliseconds**, 100 samples per route.
Page 1,000 requires the larger dataset.

| Route or filter | 500 requests | 50,000 requests |
| --- | ---: | ---: |
| Unread count | 19.6 / 52.5 | 13.6 / 19.1 |
| Notification feed | 15.7 / 22.5 | 13.1 / 17.8 |
| Student dashboard | 56.3 / 92.4 | 40.0 / 44.7 |
| New request | 43.9 / 51.1 | 34.9 / 40.0 |
| Track requests | 86.2 / 97.1 | 71.4 / 78.0 |
| Registrar requests | 52.0 / 58.1 | 766.9 / **892.3** |
| Pending filter | 52.3 / 68.5 | 74.6 / 95.7 |
| Student name search | 51.3 / 103.3 | 149.1 / 170.7 |
| Single reference search | 45.2 / 53.5 | 145.4 / 164.8 |
| Payments review | 49.6 / 84.0 | 140.0 / 177.8 |
| Requests page 1,000 | — | 802.1 / **821.0** |
| Registrar dashboard | 154.2 / 218.8 | 1,674.2 / **2,959.5** |

**Shared load affected students.** In 25 additional batches per dataset,
each batch loaded the registrar dashboard, default queue, student tracker
and unread count together. All 200 reads passed. At 50,000 requests, their
p95s were 1,065, 1,292, **866** and 34 ms respectively. The tracker took
78 ms at p95 in its own run. This smaller sample warrants a staging test
with overlapping registrar and student traffic. Machine load, cache state
and run order can all affect the comparison.

### PostgreSQL findings

Collected `auto_explain` plans with actual rows and buffer counts in a
separate process after timing. The [default queue](../src/app/%28admin%29/admin/requests/actions.ts#L135-L203)
joined related data for 50,000 requests before sorting and returning 11
rows (ten plus a next-page check). One warm execution took 754 ms and
306,674 shared-buffer hits. This build uses Prisma relation joins; changes
in both workload and code prevent attributing the difference from 27
December to a single commit.

The [registrar activity feed](../src/app/%28admin%29/admin/dashboard-data.ts#L53-L116)
requested the ten latest updates from each table. The request, payment
and appointment queries each processed 50,000 rows before limiting the
result. One instrumented render recorded 458, 972 and 971 ms respectively.
These reads can overlap. The dashboard also runs a [consistent snapshot
of counts and previews](../src/app/%28admin%29/admin/dashboard-work-data.ts#L64-L112).
The whole render issued 34 statements. Adding their durations would
overstate the elapsed page time.

### Index experiment

The experiment added four B-trees together on the disposable database:
`documentRequest(createdAt, id)` for the queue and an `updatedAt` index on
each of `documentRequest`, `payment` and `appointment` for recent activity.
They used 5.12 MiB in total. After the larger workload ran again, all four
indexes were removed for a final run of the two slowest routes. Prisma
then reported no schema drift.
No migration or application change was made.

| Full response p95 (ms) | Original | Four indexes | After removal |
| --- | ---: | ---: | ---: |
| Registrar requests | 892.3 | 53.6 | 856.0 |
| Requests page 1,000 | 821.0 | 207.0 | — |
| Registrar dashboard | 2,959.5 | 806.9 | 3,007.7 |
| Pending filter | 95.7 | 51.2 | — |
| Single reference search | 164.8 | 168.3 | — |
| Student name search | 170.7 | 176.6 | — |
| Payments review | 177.8 | 181.6 | — |
| Track requests with concurrent staff reads | 865.5 | 70.6 | — |

The first two columns use 100 samples per route, except the mixed workload
with 25 per route. After removal, each route had 20 samples. All 1,300
indexed and 40 follow-up reads passed, bringing the total to **3,840 timed
reads with zero failed checks**. These were sequential test phases; small
differences between runs are inconclusive.

The indexed queue plan read 11 rows in reverse index order, took 0.81 ms
and used 136 shared-buffer hits. The three activity queries each read ten
rows by index in under 1 ms. The dashboard still exceeded 500 ms. Its
remaining slowest statements were pickup and work queue previews and counts.

**Before rollout:** On isolated staging, test the four indexes with the
hosted connection path, concurrent submissions, pickup changes and status
updates. Measure write costs, record ordering and lock time. Profile the
remaining [work queue filters](../src/app/%28admin%29/admin/work-queue-filters.ts#L74-L100)
and reduce repeated scans while preserving the single snapshot, priority
order and unique counts. Repeat the mixed workload and check rendered cards.

### Browser measurements at 50,000 requests

Headless Chromium 159, unmodified database indexes, service worker bypassed.
Each route had five pairs of cold and warm desktop navigations (1280 × 800),
then five cold mobile simulations (375 × 812, device scale 2, 4× CPU slowdown,
100 ms latency, 4 Mbps down and 1 Mbps up). Observed at least 1.6 seconds
on desktop and four seconds on mobile. Cold means browser cache cleared;
the app server and database stayed warm. Values are medians.

| Page | Desktop LCP cold / warm (ms) | Mobile LCP (ms) | Mobile expected text (ms) | Desktop transfer cold / warm (KiB) |
| --- | ---: | ---: | ---: | ---: |
| Home | 84 / 76 | 576 | 552 | 370 / 13 |
| Student dashboard | 116 / 96 | 3,136 | 553 | 475 / 30 |
| Track requests | 132 / 116 | 976 | 932 | 515 / 41 |
| Registrar requests | 864 / 852 | 960 | 935 | 477 / 33 |
| Registrar dashboard | 896 / 888 | 592 | 1,031 | 498 / 65 |

LCP is largest contentful paint. The text check looked for the headline,
student name, a request reference or **Today’s pickups** in rendered text.
The registrar dashboard painted a large element before the pickup card
appeared. A fast first paint alone cannot verify that the queue loaded.
None of the 75 page samples recorded layout shift, document overflow or
uncaught browser exceptions. These are lab observations. Field p75 and
interaction to next paint (INP) remain unmeasured.

**Mobile install prompt.** The student dashboard exceeded the 2.5 s LCP
target in all five mobile runs (3,108–3,176 ms). A follow-up trace showed
the profile heading at 576 ms, then the [installation prompt description](https://github.com/julesuuu/OneClickCredentials/blob/319ce71921593e205b7de9a64affc6ed3148fcee/src/components/install-prompt.tsx#L19-L51)
became the largest element at 3,152 ms. After selecting **Not now**, five
more cold loads had a median LCP of **568 ms**. See the [menu-only retest](#student-dashboard-retest).

Transfer totals include the document and browser-reported resources,
including prefetches. Vercel Analytics and Speed Insights returned 404
locally and 200 on the public host. With the default Cloudinary provider,
the student dashboard still fetched `/api/uploadthing` before any photo
edit. The original avatar initialized the upload hook on mount. The landing page still
referenced 19 scripts, 266,839 bytes in total using the [level 9 gzip
method](system-readiness-audit.md#performance-and-user-experience), up
868 bytes since 27 December.

### Interaction and mail checks

With the original schema and 50,000 requests, opening the notification
bell took a median **37 ms desktop / 163 ms simulated mobile** from click
to the twentieth feed entry appearing in rendered text. Five samples each
after page load, with the installation prompt dismissed.

In the desktop registrar view, automated QA clicked **Process request**
on five separate pending cash requests. One run had mail disabled. Four
used the Resend SDK with a local HTTP test server and synthetic addresses.
Each row measures one click, first to the visible message and then to
dialog removal.

| Simulated mail response | Registrar message | Message (ms) | Dialog closed (ms) |
| --- | --- | ---: | ---: |
| Missing configuration | Skipped | 110 | 1,721 |
| HTTP 200 | Accepted | 266 | 1,989 |
| HTTP 200 after 1.5 s | Accepted | 1,568 | 3,207 |
| HTTP 422 | Rejected | 109 | 1,772 |
| HTTP 503 after 1.5 s | Check delivery before resending | 1,574 | 3,214 |

Each request moved to Processing with one in-app notice. Payment stayed
Pending and the pickup stayed Scheduled. An independent database read
inside the mail handler saw the committed status and notice before sending
each simulated response. The delay affected the registrar’s confirmation.
The [dialog also refreshes several queries before closing](../src/app/%28admin%29/admin/requests/RequestRecordDialog.tsx#L85-L108).
Check the cost of these refreshes on staging. Keep the [missed email
procedure](notification-verification.md#registrar-procedure-for-a-missed-email)
available. No external mail was sent. Provider timeouts, bounces and inbox
placement remain separate checks.

## Student dashboard retest

**31 December 2026 · local UI comparison.** Two Next.js production builds
used the dashboard and its navigation with synthetic profile, session and
notification responses. The browser intercepted upload requests. The
request and transaction routes used the shared student header with placeholder
page bodies. Compare the two runs below separately from the full application
measurements above.

| Cold mobile dashboard | `319ce71` | Revised UI |
| --- | ---: | ---: |
| Median LCP (range), ms | 3,104 (3,092–3,140) | 1,032 (1,016–1,036) |
| Automatic installation sheets | 5/5 | 0/5 |
| UploadThing requests before editing a photo | 5/5 | 0/5 |

Chromium 159, five new contexts per build, 375 × 812, device scale 2, 4× CPU
slowdown, 100 ms latency, 4 Mbps down and 1 Mbps up. The browser cache and
service worker were disabled. Each visit ran for five seconds. The profile
heading remained the largest element after the change. No layout shifts,
horizontal overflow or browser exceptions occurred. **Account → Install app**
showed manual steps for both complete and incomplete profiles. A simulated
native prompt ran once, only after selecting the menu action.

At 360 and 1280 px, axe-core 4.14.1 flagged a visible label mismatch in all
six original light-mode views. The revised bell includes **9+** and the exact
unread count. The photo button includes the displayed initials. Dark-mode
badge contrast rose from 2.88:1 to 6.55:1; light mode measured 4.78:1.
All 12 revised scans across both themes reported zero violations using WCAG
A/AA tags through 2.2. Axe could not resolve `aria-controls` while the
popups were closed. At both widths, Enter opened the matching panel and
Escape returned focus to its trigger. [Device and voice checks](physical-device-test.md#student-dashboard-retest)
and field performance remain open.
