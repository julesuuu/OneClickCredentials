# Admin Dashboard — Queue-First Inbox (Direction A)

Date: 2026-12-16
Status: Approved direction (visual mockup accepted in brainstorm session); awaiting final approval of this doc before implementation planning.

## Intent and why

The registrar opens `/admin` to work a queue — process new requests, release ready documents, review payments, and see today's pickups. The current page gives equal weight to background totals (students, document types) and hides status/activity inside a collapsed disclosure, so the actionable work is not what the eye lands on first.

This redesign reorders the existing dashboard around the queue. No new data, no new features — hierarchy and layout only.

## Goals

- Needs-attention items are the first thing seen and each row is a direct deep link to the filtered work list.
- Today's pickups and the status counts are visible without expanding anything.
- Recent activity is visible on load, not behind a disclosure.
- Background totals (active requests, students/new this month, document types) shrink to one quiet context line under the date.
- Status is shown as labelled proportional bars (counts in text) rather than the current tiles — bars reinforce, words carry meaning.

## Non-goals

- No new queries or data: reuse `getAdminDashboardData()` as-is (13 queries, bounded). Oldest-pending age, trends, and targets are explicitly out — the data layer has no targets/benchmarks, and bar-chart guidance (bullet/funnel) needs monotonic values or a target, neither of which exists. Future data additions are a separate request.
- No calendar view, per-slot capacity, bulk actions, or exports (PRODUCT.md deliberate exclusions for this milestone).
- No palette/identity change: keep Paper/Ink tokens, Registrar Orange Signal Rule, Geist/Geist Mono, flat cards with hairline rings, existing tone tokens (`--tone-warning/info/success-*`, `--destructive-text`). The design-system search's dark slate palette and Fira type were rejected as off-brand.
- No changes outside the admin dashboard page (sidebar/header/search untouched).

## Approaches considered

- **A — Queue-first inbox (picked).** Left column: needs-attention queue rows, then recent activity. Right rail: today's pickups, then status pipeline bars. Stats demoted to a context line. Best matches the registrar's actual job (work the queue from one screen, desktop-first).
- **B — Command center (rejected).** Linkable KPI cards and a large pipeline chart up top, queue below. Reads impressively as a demo but pushes tasks below the first screen; leans on the hero-metric pattern DESIGN.md warns against inside the app.
- **C — Schedule-first (rejected).** Today's pickups timeline leads. Strong during pickup hours, weak for morning triage; processing requests is the primary job.

Direction A was shown as a browser mockup with sample counts and approved by clicking "Right direction" (choice `approve` recorded in the brainstorm session events).

## The design

Page (desktop, `lg` and up):

```
Wednesday, December 16, 2026
5 active requests · 12 students (3 new this month) · 6 document types available

┌─ Needs attention ──────────────┐  ┌─ Today's pickups ────────┐
│ [icon] Requests to process   3 │  │ 9:00 AM  Juan Dela Cruz  │
│ [icon] Payments to review    1 │  │ 10:30 AM Ana Reyes       │
│ [icon] Ready for pickup      2 │  │ 1:00 PM  Jose Rizal Jr.  │
│ (all caught up empty state)    │  │ View today's schedule (4)│
└────────────────────────────────┘  └──────────────────────────┘
┌─ Recent activity ──────────────┐  ┌─ Requests by status ─────┐
│ rows: icon, title, detail,     │  │ Pending    ▓▓░░        3 │
│ status pill, mono time         │  │ Processing ▓░░         2 │
└────────────────────────────────┘  │ Ready      ▓░░         2 │
  (left column, 3fr)                │ Completed  ▓▓▓▓▓▓    12 │
                                    │ Rejected   ▓░          1 │
                                    └──────────────────────────┘
  (right rail, 2fr; stats line replaces the old stat strip)
```

Details:

- **Context line** under the date carries the former stat-strip numbers as one muted sentence (active requests, students + new this month, active document types). Inactive document types count moves next to it or under the status card — builder's call, keep it visible somewhere quiet.
- **Needs attention** becomes a row list in the existing `NeedsAttention` card: tone-tinted icon chip, label + description, large tone-tinted count at right, whole row a link to the existing filtered hrefs. Order: requests to process, payments to review (now including the ₱ pending total in its description), ready for pickup. Empty state ("You're all caught up.") unchanged in copy.
- **Today's pickups** card moves to the right rail unchanged in content (next 5 upcoming, time-slot chips, schedule link with total count).
- **Requests by status** replaces tiles with labelled bars: stage name in text, proportional track filled with the canonical status hue (darkened steps that already pass contrast as text — amber `#b45309`-family warning text, sky, emerald, destructive), count in mono/tabular at right. Zero-count stages are omitted (current behaviour) except keep meaning clear.
- **Recent activity** uses the existing `AdminActivityFeed` unchanged, promoted out of the `<details>` disclosure to a visible card under the queue. The disclosure element is removed entirely.
- **Headings:** page `h1` stays sr-only "Dashboard"; card titles `h2` ("Needs attention", "Today's pickups"); "Requests by status" and "Recent activity" become `h2` or `h3` in outline order — builder keeps a sequential outline (h1 → h2 sections, feed title h3 if nested).
- **Responsive:** below `lg`, single column in DOM order: context line, needs attention, today's pickups, status, recent activity. Touch targets and focus rings stay as current (44px phone / compact desktop).

## Components touched (implementation sketch)

- `src/app/(admin)/admin/page.tsx` — restructure grid: context line, two-column layout, status bars (small inline render or tiny local component), remove `<details>` wrapper.
- `src/app/(admin)/admin/NeedsAttention.tsx` — row emphasis (count placement already tone-tinted; add peso total to payments description via existing data).
- `src/app/(admin)/admin/AdminActivityFeed.tsx` — reuse as-is inside its card.
- `actions.ts` — unchanged. All needed data already returned.
- Tests: dashboard page tests if any assert the old order/disclosure; update to new structure. Full suite must pass; `tsc`/ESLint/detector clean.

## Constraints

- DESIGN.md rules: Signal Rule (Registrar Orange at most one element — none spent here; counts use functional tone text, not orange), Tabular Rule (times/references/counts mono or tabular), Flat-by-Default (no resting shadows; hairline rings only).
- Accessibility (WCAG 2.2 AA): status never colour-alone (bar labels + counts are text), visible focus, 44px targets at phone width, sequential headings.
- Verification: code-level checks plus, if a dev server/session is available, a rendered look at desktop and phone widths (not yet done for admin pages generally).

## Left to the builder

- Exact spacing/rhythm (craft floor: tight groups, more space above headings than below), bar track heights/widths, and where the inactive-document-types count sits.
- Whether status bars live inline in `page.tsx` or a small `StatusBars` component — pick the simpler that keeps `page.tsx` readable.
- Empty/zero states for status (no requests at all) — keep current "No requests yet." copy.
