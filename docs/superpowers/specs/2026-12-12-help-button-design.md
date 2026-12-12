# Help Button (`?`) on Auth Screens with Contextual Guides

## Intent

Students get stuck at the front door — creating an account, signing in,
finding an emailed code, or resetting a password — often with no account and
no dashboard (hence no sidebar Help) to reach. A `?` help button on the auth
screens should open the exact guide for that moment, already expanded. This
supersedes the entry-point decision in
`2026-12-12-student-help-center-design.md` that authentication pages have no
floating button; the help center itself (routes, eight guides, EN/Filipino,
accordion behaviour) is unchanged.

## Scope decision

- **Chosen: auth screens only.** Floating `?` on every `/auth/[path]` screen
  except the transient `callback`/`sign-out`, each opening its matching
  guide. The landing page keeps its existing floating `?` (rebuilt on the
  shared component); the dashboard keeps its existing sidebar Help.
- **Not built:** help icons in `PublicHeader`/`DashboardHeader` and inline
  contextual links (onboarding, transactions, payment, pickup, security).
  These were considered — the header icon would help on phones where the
  sidebar hides in a drawer, and a floating `?` inside student pages would
  duplicate it and risk covering checkout CTAs — but the user chose the
  smaller auth-only scope. They can be added later on the same
  `?guide=` contract without rework.
- **Rejected earlier:** plain `/help` link on all screens (lands on a closed
  eight-topic list; loses typed form state on navigation either way, so the
  preselected guide is worth the small help-page change) and an in-place
  drawer (preserves form state, but reflowing the illustrated guides into a
  sheet is disproportionate here).

## URL contract

- Public: `/help?guide=<id>`; signed-in student: `/dashboard/help?guide=<id>`.
- Valid ids are the eight guide ids (`sign-in`, `otp`, `request`, `payment`,
  `tracking`, `notifications`, `pickup`, `troubleshooting`), enforced by a
  shared type/validator in `guide-data.ts` so a bad link fails soft: unknown
  or missing `guide` renders all topics collapsed, exactly as today.
- `/help` preserves a valid `guide` when redirecting a student to
  `/dashboard/help?guide=<id>` (existing redirect behaviour gains the
  pass-through; signed-out/expired sessions must not loop).
- The selected guide renders expanded on load and scrolled into view under
  the sticky header. Switching EN/Filipino keeps it open, as today.

## Components

- `HelpButton` (floating variant): reproduces the landing page's current
  `?` — 44px target, `?` glyph in a filled circle, safe-area aware,
  bottom-right, visible focus ring — extracted from `src/app/page.tsx` into
  a shared component under `src/components/`. Takes an optional guide id
  and renders a Next link (`/help?guide=<id>`, or generic `/help`) with
  `aria-label="Help"` (guide-specific where useful, e.g.
  "Help: find my email code"); the glyph is `aria-hidden`.
- Auth-path → guide mapping as a pure exported helper (unit-tested):
  `sign-in`/`sign-up`/`two-factor`/`magic-link`/`accept-invitation` →
  `sign-in`; `email-otp`/`email-verification` → `otp`;
  `forgot-password`/`reset-password`/`recover-account` → `troubleshooting`;
  anything else → `sign-in`.

## Placement

| Where | Form | Opens |
|---|---|---|
| Landing `/` | floating `?` (existing, now shared component) | `/help` (generic) |
| Auth `/auth/[path]`, all but `callback`/`sign-out` | floating `?` | per mapping above |

No other surfaces change: no header icons, no dashboard or inline links, no
admin/account-page buttons, no new guide content. The auth page needs bottom
clearance so the floating `?` never covers the form's submit button on short
phone viewports (check at 320px width).

## Acceptance

- Signed out: every auth path's `?` opens `/help?guide=…` with the mapped
  guide expanded and in view; unknown `?guide=` values degrade to
  all-collapsed; language switch preserves the open guide.
- `npm test` (including new mapping/validator tests), `npm run lint`,
  `npm run build` pass; `/help` and `/dashboard/help` in build output.
  Manual check at 320px / typical phone / desktop: no horizontal overflow,
  ≥44px target, visible focus, floating `?` never covers a primary button.
- Run `graphify update .` after code changes.
