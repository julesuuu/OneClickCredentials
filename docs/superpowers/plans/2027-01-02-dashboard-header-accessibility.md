# Student dashboard header accessibility implementation plan

**Goal:** Keep all five header controls visible, separate and usable at 200% text.

**Architecture:** Let the student header reflow based on the space left by the
sidebar. Keep the existing controls, navigation order and normal 50px row.

**Tech stack:** Next.js, Tailwind CSS and Playwright with disposable PostgreSQL.

**Spec:** [Dashboard top bar](../specs/2026-12-04-dashboard-hub-design.md#top-bar)
and the [student request review][review].

[review]: 2027-01-01-student-request-skill-reviews.md#approved-fixes-and-verification

## Constraints and review focus

- Leave the shared sidebar, admin header and payment flow unchanged.
- Check 768 CSS px with the sidebar expanded, collapsed and reopened.
- Check 320 CSS px with the mobile drawer closed.
- Check the Dashboard link on the home page and beside a route label.
- Keep focus visible and Tab order consistent with the layout.
- Preserve the single row at default text size on the request page.

## Reproduce, fix and verify

- [x] Reproduce with a synthetic student on `/dashboard` and `/dashboard/requests/new`.
  At 768 px with the root font at 200%, the header was 224 px wide. The sidebar
  and theme buttons shared the same 72 × 72 px box and the account button started
  at x = 752 px. At 320 px the buttons extended 19 px above the viewport.
- [x] Add `tests/e2e/dashboard-header.spec.ts`. Both Chromium projects failed on
  `df6ffe6`: the controls collided at 320 px and the Request label disappeared
  at 768 px.
- [x] Adjust `src/components/dashboard-header.tsx`. A container query lets the
  actions wrap together when space runs out. The Dashboard link uses its home
  icon beside the route label in compact layouts and keeps its accessible name.
- [x] Verify the default row height, control bounds, keyboard order, sidebar
  toggling and navigation back to the dashboard. `npm run test:e2e -- dashboard-header
  --repeat-each=5` passed 10/10. The full browser suite passed 18/18.
- [x] Run ESLint, route type generation, TypeScript, the production build,
  1,268 unit tests and 54 disposable PostgreSQL tests. All passed.

## Additional checks and follow-up

Local Chromium checks covered 60 widths from 320 to 1,536 CSS px and 14 root
font sizes from 100% to 200% on the dashboard, request and terms pages. No
controls overlapped. Long breadcrumbs such as “Terms of Service” still use
an ellipsis when space runs out. Focus rings and pointer targets were checked
at seven widths in both themes. Physical devices and screen readers were
outside this check.

Two issues also reproduced on `df6ffe6`: Escape from the account menu left
focus on the document body, and axe flagged the Notifications popup's heading
level. The notification trigger's `aria-controls` check was inconclusive in
axe; the referenced element was present and visible when the popup opened.
These menu behaviors are separate from the header layout.
