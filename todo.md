# TODO — OneClickCredentials

> **Last audited:** 2026-12-08 on `main` (`d7634b3`).
> **Scope settled:** 2026-12-08 grilling session — the target is a **capstone
> defense/demo**, not a live school deployment.
> This file reflects the code and the decisions we made, not the original plan.
> Historical specs remain in `docs/superpowers/`.

## How to read this file

| Mark | Meaning |
| --- | --- |
| `[x]` | Shipped and verified in the codebase |
| `[ ]` | Open — implementation agreed |
| `[~]` | Parked — not now |
| `[—]` | Retired, superseded, or explicitly dropped |
| `[?]` | Still undecided |

---

## ✅ Verified shipped

### Foundation

- [x] Next.js 16 App Router, TypeScript strict mode, Tailwind, shadcn/ui
- [x] Prisma + PostgreSQL, migrations, demo seed (`npm run seed`, idempotent)
- [x] Better Auth: email/password, email OTP, two-factor, passkeys, admin plugin
- [x] Separate `(student)` and `(admin)` route groups with server-side role gates
- [x] `requireStudent()` / `requireAdmin()` guards in `src/lib/auth-guards.ts`
- [x] Root `error.tsx`, `global-error.tsx`, and `not-found.tsx`
- [x] Vitest suite — **218 tests passing** (24 files)
- [x] Vercel Analytics + Speed Insights
- [x] `.env.example`

### Student experience

- [x] Three-step onboarding: personal details → school details → review
- [x] Profile page with editable details and profile photo upload
- [x] Multi-document request with reference numbers
- [x] Duplicate-submit guard via `submitToken`
- [x] Request flow: details → payment → pickup
- [x] Payment options: cash at pickup, or online via Xendit hosted checkout
- [x] Pickup booking: admin-opened dates, AM/PM, same-day, 90-day window
- [x] Reschedule and cancel pickup
- [x] Transactions tracker: stage progress, payment/pickup actions, rejection reasons
- [x] In-app notification bell (30s polling, mark one/all as read)
- [x] Transactional email via Resend + React Email
- [x] Landing page and legal pages

### Admin experience

- [x] Dashboard: six linked stat cards, activity feed, “Needs attention” queue,
      requests-by-status breakdown
- [x] Students: searchable directory (name, student number, email)
- [x] Requests: search/filter, status transitions, reject with reason
- [x] Document types: create/edit, price, active/inactive
- [x] Payments: list, detail dialog, mark paid, mark refunded, event history
- [x] Appointments: list/filter, status transitions, open/close pickup dates

### Payments

- [x] Xendit hosted checkout (PayMongo integration was removed in `cfc8ebd`)
- [x] Webhook signature verification and amount validation
- [x] Return-page fallback for payment status
- [x] Cash collection with admin “mark paid”
- [x] Manual refunds (admin marks refunded; no gateway refund call)
- [x] Duplicate-protected payment state transitions and `PaymentEvent` audit trail

---

## ✅ Decisions from the 2026-12-08 grilling

| # | Item | Decision |
| --- | --- | --- |
| 1 | Completion bar | **Capstone defense/demo**, not a live deployment. |
| 2 | `/admin/documents` | **Remove** the placeholder route and sidebar link. |
| 3 | Pickup capacity | **Skip.** No enforced per-session cap. |
| 4 | Appointment calendar | **Skip.** Table + availability manager is enough. |
| 5 | Admin notifications | **No admin bell or email.** Treat `/admin` as the inbox: stat cards + activity feed + a “Needs attention” list. Seed student notifications instead. |
| 6 | Bulk actions | **Drop.** Row-by-row dialogs demo better. |
| 7 | CSV/PDF export | **Drop.** No reporting artifact. |
| 8 | Monthly report | **Drop.** Dashboard is the reporting surface. Revisit only if the rubric explicitly requires it. |
| 9 | Automated refunds | **Keep manual.** Admin marks refunded and completes it in Xendit. |
| 10 | Dedicated notifications page | **Drop.** Bell popover only. |
| 11 | Admin loading states | **Resolved 2026-12-24:** per-route skeletons only, no broad fallback (see Resolved below). |
| 12 | Pickup reminders | **Drop.** Booking and status emails already fire; no cron/scheduler. |
| 13 | Saved time | **Demo data + rehearsal first**, then polish if time remains. |

---

## [—] Retired / superseded

Do **not** rebuild these without reopening the decision.

- [—] **Student enrollment verification** — the `isVerified` queue, decline
      reason UI, and verification page are gone. `isVerified` / `declineReason`
      columns remain in the schema but no action sets them.
- [—] **Proof-of-enrollment upload** — removed from onboarding.
- [—] **Payment receipt uploads** — students no longer upload or view receipts.
      Admins can still see historical upload rows.
- [—] **PayMongo integration** — replaced by Xendit.
- [—] **Separate student dashboard with greeting, stat cards, activity feed,
      upcoming appointment, balance** — replaced by the profile-first
      `/dashboard` plus the `/dashboard/transactions` tracker.
- [—] **Per-module student pages** — these now redirect:
      `/dashboard/documents`, `/dashboard/appointments`,
      `/dashboard/payments`, `/dashboard/settings`,
      `/dashboard/notifications`, `/dashboard/verification`.
- [—] **`/admin/students` as a verification queue** — now a student directory.
- [—] **`requireAuth()` as a separate helper** — not needed; the two existing
      guards cover all call sites.
- [—] **Enrollment and payment proof uploads** — only private profile
      photos are supported through `/api/profile-photo`.

---

## [—] Out of scope for the capstone demo

Revisit only if the project continues after the defense.

- [—] Per-slot pickup capacity and conflict prevention.
- [—] Calendar view for admin appointments.
- [—] Admin bell, admin email blasts, or announcements.
- [—] Bulk approve/decline/refund actions.
- [—] CSV/PDF export and monthly reports.
- [—] Automated Xendit refunds.
- [—] Dedicated `/dashboard/notifications` page.
- [—] Scheduled pickup reminder emails (requires cron + idempotency).
- [—] Admin loading skeletons beyond the existing ones (parked with page
      removals).

---

## Resolved 2026-12-24 — page removals & admin loading states

- **No further page removals.** Every current admin route survives:
  sidebar-linked Dashboard, Requests, Payments, Appointments, Accounts,
  Documents (`/admin/document-types`), Availability; the four Legal pages
  under `/admin` (intentional `basePath` wrappers linked from the sidebar
  Legal submenu, mirroring the student workspace); and Lookup, which has
  no route — it is embedded in the dashboard page. `/admin/students` and
  the legacy student pages (`documents`, `payments`, `requests`,
  `appointments`, `notifications`, `settings`, `verification`) stay as
  redirect shims so old bookmarks and deep links keep working.
  `/superadmin/accounts` also stays: it is the superadmin role-routing
  destination, reusing `AccountsManager` behind the stricter guard.
  The admin sidebar (`admin-sidebar.tsx`) and header labels
  (`admin-header.tsx`) already match this route set — no changes needed.
- **Admin loading states.** Per-route `loading.tsx` only — no broad admin
  fallback, which was removed for showing unrelated skeletons during
  navigation. Payments gained its route skeleton alongside the existing
  appointments one; other admin routes keep their in-manager skeletons.

---

## Module status (current)

| Module | Status | Notes |
| --- | --- | --- |
| 1. Student profile | ✅ Done | Onboarding, profile, photo. Verification retired. |
| 2. Document types | ✅ Done | Admin CRUD-style manager, soft active/inactive. |
| 3. Document requests | ✅ Done | Multi-document, reference numbers, rejection flow. |
| 4. Payments | ✅ Done | Xendit online, cash on pickup, manual refunds. |
| 5. Notifications | ✅ Done | Student bell + email. Admin uses dashboard as inbox. |
| 6. Appointments | ✅ Done | Booking/reschedule/cancel/availability. No capacity/calendar. |
| 7. Admin dashboard | ✅ Done | Stats, activity, status breakdown, “Needs attention” queue. |
| 8. Demo data | ✅ Done | Admin + student credentials, document types, requests at every stage, payments, appointments, notifications. Rehearse before the defense. |

---

## 💡 Design decisions that still hold

- **Profile first, tracker second:** `/dashboard` shows the student profile;
  all request work lives in `/dashboard/transactions` and the request flow.
- **One request, many documents:** `DocumentRequest` + `DocumentRequestItem`
  replaces the old one-document-per-request model.
- **Payment and pickup stay attached to the request:** booking a pickup does
  not imply documents are ready; cash chosen at pickup is not paid yet.
- **A request can only be completed after payment is `Paid`.**
- **Cancel request and cancel pickup are separate actions.**
- **Dates are calendar dates in Asia/Manila:** stored at UTC midnight, parsed
  and formatted in UTC to avoid timezone drift.
- **Admin-opened pickup dates:** a date is bookable only when an
  `AppointmentDate` row exists with `isOpen = true`.
- **Xendit is the gateway:** online payments use hosted checkout; existing
  PayMongo rows are historical only.
- **The admin dashboard is the admin inbox:** stat cards + activity feed +
  “Needs attention”; no separate admin notification system.

---
## 🎨 Impeccable audit backlog (technical checks via `impeccable audit`)
Unaudited real pages still need `impeccable audit` runs (accessibility, performance,
theming, responsive, implementation integrity).

### Student dashboard
- [x] `/dashboard/profile` — Edit profile re-audited (14/20 → 17/20)
  - [x] Keep Cancel, Save changes and personal fields visible at 320px with 200% text.
  - [x] Show linked errors beside invalid fields and clear stale feedback after correction.
  - [x] Improve light-mode error summary contrast and re-audit both themes.
- [x] `/dashboard/onboarding` — 3-step setup re-audited (14/20 → 17/20)
  - [x] Show custom citizenship on Review and fix prompt and error contrast.
  - [x] Improve citizenship keyboard navigation, required state and mobile target.
  - [x] Associate LRN errors with the input, align review labels, then re-audit.
- [x] `/dashboard/security` — Security re-audited (14/20 → 17/20)
  - [x] Label the sign-in email field and expose the three card titles as headings.
  - [x] Keep settings and the two-factor dialog usable at 150–200% text.
  - [x] Restore keyboard focus to Enable Two-Factor on close and re-audit.
  - [ ] Verify Set Password with a live passwordless account (isolated UI check passed).
- [x] `/dashboard/help` — Help Center re-audited (16/20 → 17/20)
  - [x] Keep guide visuals and the language selector usable at enlarged text sizes.
  - [x] Verify English/Filipino guides, accordions, and guide deep links, then re-audit.
- [x] `/dashboard/requests/new` — New Request re-audited (15/20 → 17/20)
  - [x] Keep document cards, totals and payment methods readable at 150–200% text.
  - [x] Wrap or stack actions so checkout stays onscreen with the sidebar open.
  - [x] Align document typography with DESIGN.md and re-audit both steps.
  - [x] Show the 3-step progress (Details → Payment → Pickup appointment) on the form itself, not only after saving.
- [x] `/dashboard/requests/[id]` — Request stepper re-audited (15/20 → 17/20)
  - [x] Reflow the progress header and step labels at enlarged text sizes.
  - [x] Keep details, payment and pickup actions visible at 150–200% text.
  - [x] Bring the focused step into view after keyboard navigation and re-audit.
  - [x] Verify unpaid and unbooked states with demo data (`npm run demo:states`): Pending payment, Ready without a pickup booking, and a no-payment request whose payment step shows “Payment details are unavailable.”
- [x] `/dashboard/transactions` — Transactions tracker re-audited (15/20 → 16/20)
  - [x] Reflow cards, progress, and actions based on available width at enlarged text sizes.
  - [x] Give request links distinct names and re-audit the tracker.
  - [x] Keep the reschedule calendar and cancel confirmation onscreen at 200% text.
  - [x] Keep the status badge on one line at small widths (shortened “Ready for pickup” to “Ready”) and the 4-stage strip in one row when it fits.
  - [x] Verify empty (sample student with no requests: “No requests yet”), rejected (rejection-reason flow page), and paginated states with demo data (`npm run demo:states`).
  - [x] Verify the pay and schedule actions end-to-end with demo data (`npm run demo:states`): cash-at-pickup submission on the failed-payment request (advanced to booking) and a pickup booking confirmation (Jan 12, 2027 AM); reset afterward. Online checkout launch still not exercised (external Xendit).
- [x] `/dashboard/payments/success` — Payment status re-audited (16/20 → 17/20)
  - [x] Stack paid-detail labels and values and wrap actions at enlarged text sizes.
  - [x] Expose amount, documents, and reference as a definition list and re-audit.
  - [x] Verify paid, confirming, failed, and expired states on this success page with demo data (`npm run demo:states`).
  - [ ] Verify the review state on this success page — it requires a Xendit session reconciliation outcome (the API host is hardcoded to api.xendit.co), so local demo data cannot reach it; the equivalent PaymentStep “Payment needs verification” state is verified.
- [x] `/dashboard/cookies` — Cookie Policy audited (16/20; no code changes needed)
  - [x] Verify headings, lists, and mailto link at enlarged text sizes and re-audit.
  - [ ] Replace placeholder phone and address with the school's real contact details.
- [x] `/dashboard/data-protection` — Data Protection audited (16/20; no code changes needed)
  - [x] Verify headings, lists, and contact links at enlarged text sizes and re-audit.
  - [ ] Replace placeholder phone and address with the school's real contact details.
- [x] `/dashboard/privacy-policy` — Privacy Policy audited (16/20; no code changes needed)
  - [x] Verify headings, lists, and contact links at enlarged text sizes and re-audit.
  - [ ] Replace placeholder phone and address with the school's real contact details.
- [x] `/dashboard/terms-of-service` — Terms of Service audited (16/20; no code changes needed)
  - [x] Verify headings, lists, and contact links at enlarged text sizes and re-audit.
  - [ ] Replace placeholder phone with the school's real contact details.

### Admin
- [x] `/admin/payments` — RequestsManager payment view audited
  - [x] Wrap the Needs review / Payment history tabs and the pagination row so they stay onscreen at enlarged text sizes (at 768px/200% the method select label truncates inside its capped width, but the control stays reachable).
  - [x] Stack the mobile record card to one column when the table container is narrow, so student names no longer break per character at 320px/200% text.
  - [x] Show the request reference (OCC-…) as the row link instead of the payment's internal reference; the payment reference stays searchable and in the record dialog.
  - [x] Verify review/history views, status/method/date/search filters, sort, pagination, empty states, and the record dialog (open/close, focus return) at 320–1440px through 200% text, light and dark.
  - [x] Verify the empty review queue (“No payments waiting for review”), “Verify checkout” rows/dialog, and mark-paid/refund actions with demo data (`npm run demo:states`); actions exercised on demo records and reset afterward.
- [x] `/admin/requests` — admin requests page audited (shared RequestsManager; inherits the payments tab/pagination/card fixes)
  - [x] Fix the record dialog at 320px/200% text: widen it slightly so the title wraps by word, stack the details list to one column in narrow dialogs (status badge no longer overflows; full-width rows use `col-span-full` so they cannot crush the first column to 0px), and stack document rows above their prices.
  - [x] Verify status filters, search (match/no-match), date filter, sort, pagination, and the record dialog for Pending (Reject confirm dialog opened and cancelled, “Process request” present), Completed, and Cancelled requests, plus the “View payment” cross-link and focus return, at 320–1440px through 200% text, light and dark.
  - [x] Verify Processing/Ready/Rejected requests and their dialog states with demo data (`npm run demo:states`): next-step buttons, paid/refunded rejection block, completion-blocked message for unpaid Ready requests, and rejection reason display. Status-transition and reject submissions were exercised on demo records (reset afterward).
- [x] `/admin/document-types` — document types manager audited
  - [x] Let the page header and the “Add Document Type” button wrap/shrink into the content column at enlarged text (button stays reachable at 768px/200%, where the expanded admin sidebar squeezes the column; the single-word “Documents” heading still paints past its box there but remains onscreen).
  - [x] Wrap card headers and action rows so status badges and action buttons move below the name/price instead of crushing them at narrow widths.
  - [x] Widen the create/edit dialogs on small screens and reduce the header right padding so titles and descriptions wrap by word at 320px/200% text.
  - [x] Verify the table (desktop), cards (below `lg`), create/edit dialog opening and empty-submit validation, delete confirmation (focus lands on Cancel), and edit prefill at 320–1440px through 200% text, light and dark. Create/update/enable/disable/delete actions exercised on a temporary document type and removed afterward.
  - [x] Verify the empty state (“No Document Types — Create your first document type to get started”) via a backup → clear → restore cycle (6 types / 31 request items restored intact).
- [x] `/admin/accounts` — accounts page audited (shared `AccountsManager`; inherits into `/superadmin/accounts`, whose wrapper/prefetch audit stays separate below)
  - [x] Let the header title shrink (`min-w-0`) and the “Create account” button shrink/wrap (`max-w-full shrink whitespace-normal`) so it stays onscreen at 768px/200% text, where the expanded admin sidebar squeezes the column to ~192px and the button previously ran to 814px in a 768px viewport.
  - [x] Cap the ban-expiry select at its column width (`min-w-0` column + `max-w-full` trigger) so it no longer overflows the detail dialog at 320px/200% text (was 384px in a 320px viewport) or 768px/200%.
  - [x] Stack the account/student-profile definition lists to one column in narrow containers (`@container` on the summary, `@xs:grid-cols-2` with `min-w-0` cells) so values and the Complete/Incomplete badge stop crushing/overflowing at 320px/200% text; two columns return at desktop widths.
  - [x] Constrain the confirm-alert grid track (`grid-cols-[minmax(0,1fr)]`) and let alert/delete/create footer buttons wrap and cap at small widths (`max-md:[&_button]:max-w-full max-md:[&_button]:whitespace-normal`) so titles and actions like “Revoke all sessions” stay inside the alert at 320px/200% text.
  - [x] Verify search (match/no-match + clear), name sort (`aria-sort`), the table (reduced columns below `@2xl` with role/status badges under the name), account detail dialog (summary, ban form, promote/delete disabled reasons), ban/impersonate/revoke confirm alerts (focus lands on Cancel), create dialog (empty-submit validation + focus to first invalid field, discard confirmation, focus return to opener), and pagination controls at 320–1440px through 200% text, light and dark.
  - [x] Verify the superadmin variant (role/profile/status filters, Role column, promote/demote and delete dialogs) signed in as the demo superadmin (`superadmin@oneclick.edu`, added to the seed in #132) — see the `/superadmin/accounts` audit below.
- [x] `/admin/cookies` — cookie policy (basePath=/admin) audited (wrapper into the shared legal component audited at `/dashboard/cookies`; no code changes needed)
  - [x] Verify headings, lists, and mailto link inside the admin layout at enlarged text sizes and re-audit.
  - [ ] Replace placeholder phone and address with the school's real contact details.
- [x] `/admin/data-protection` — data protection (basePath=/admin) audited (shared component; no code changes needed)
  - [x] Verify headings, lists, and contact links inside the admin layout at enlarged text sizes and re-audit.
  - [ ] Replace placeholder phone and address with the school's real contact details.
- [x] `/admin/privacy-policy` — privacy policy (basePath=/admin) audited (shared component; no code changes needed)
  - [x] Verify headings, lists, and contact links inside the admin layout at enlarged text sizes and re-audit.
  - [ ] Replace placeholder phone and address with the school's real contact details.
- [x] `/admin/terms-of-service` — terms of service (basePath=/admin) audited (shared component; no code changes needed)
  - [x] Verify headings, lists, and contact links inside the admin layout at enlarged text sizes and re-audit.
  - [ ] Replace placeholder phone with the school's real contact details.
- [x] `/superadmin/accounts` — superadmin account page audited (guard + SSR-prefetch wrapper around the shared `AccountsManager` audited at `/admin/accounts`; no code changes needed)
  - [x] Verify the superadmin-only surfaces as `superadmin@oneclick.edu`: Person/Role/Profile/Status/Joined columns (role/status badges also render under the name below `@2xl`), Role filter (Admins → 1 account), Student profile filter (No profile yet → superadmins + admin), Account status filter (Banned → “No accounts match…” empty state, clear restores), and link-free request list in the detail dialog.
  - [x] Verify promote (student), demote (admin), and delete dialogs are enabled for superadmins and stay onscreen at 320px/200% text (delete stays disabled until the typed email matches; alerts focus Cancel), the create dialog shows the account-role select, and self-detail guards read correctly (“Superadmin accounts are not mutable here.” / “This is your own account.”).
  - [x] Verify the guard: an admin session opening `/superadmin/accounts` redirects to `/admin`; signed-out visits redirect to sign-in. The wrapper server-prefetches the current list query, so rows render without a loading skeleton on first paint.
  - [x] Verify the list at 320px, 768px, and 1440px through 200% text: no offscreen or clipped controls (at 1440px/200% the `@2xl` columns collapse under the name by design, since the 42rem container threshold doubles with the root font size).

### Public
- [x] `/help` — public help page audited (same `HelpGuides` as `/dashboard/help`; the public wrapper adds `PublicHeader` and the student redirect)
  - [x] Cap the signed-in account menu (`UserButton` content: `min-w-0 max-w-[calc(100vw-1rem)]`, user name/email `truncate` with `min-w-0` chain) — at 320px/200% text the menu's `min-w-56` made it 448px wide in a 320px viewport, pushing Settings/Sign Out offscreen; it now fits the viewport and ellipsizes the name/email.
  - [x] Verify signed-out access (8 guides, Sign In/Sign Up account menu), English/Filipino toggle with cookie persistence across reload, `?guide=` deep links opening the matching accordion, invalid guide ids ignored, and keyboard/accordion interaction at enlarged text sizes.
  - [x] Verify signed-in behavior: students redirect to `/dashboard/help` preserving the guide deep link (and language cookie), while admin sessions stay on the public page with the signed-in account menu.
  - [x] Verify the public header and guides at 320px and 768px through 200% text, light and dark: no offscreen or clipped controls.
- [x] `/account/[path]` — account settings audited (staff shell + library `AccountView` cards; students redirect to the workspace profile/security pages)
  - [x] Keep the library cards usable at enlarged text via `AccountView` card slot overrides (`src/app/account/[path]/page.tsx`): card footers and session cells wrap, action buttons cap at the card width, wrap labels, and keep a minimum height (`h-auto min-h-11 py-2 sm:min-h-9`) instead of running offscreen — at 768px/200% text the password Save and Enable Two-Factor buttons previously overflowed to 857px/1028px in a 768px viewport, and session rows to 497px at 320px.
  - [x] Cap card dialogs at the viewport height with internal scroll (`grid-cols-[minmax(0,1fr)] max-h-[calc(100dvh-2rem)] overflow-y-auto`) — the Delete Account dialog was 1112px tall in an 800px viewport at 320px/200% text with Cancel below the fold.
  - [x] Verify signed-out redirect to sign-in; student redirects (`settings` → `/dashboard/profile`, `security` → `/dashboard/security`, `teams`/`api-keys` → `/dashboard`); unknown segments 404; admin Back exits to `/admin`.
  - [x] Verify settings (Name/Email cards), security (Change Password empty-submit validation, Providers, Two-Factor dialog focus-to-password and focus return on Escape, Sessions Sign Out/Revoke rows, Delete Account dialog open/cancel without submitting), `api-keys` view, and the shell header/back/breadcrumb/nav at 320px and 768px through 200% text, light and dark. The `teams` segment renders the shell with an empty view (library teams view disabled), reachable only by direct URL.

### Notifications
- [x] NotificationBell component (`src/components/notifications/notification-bell.tsx`) rendered in `dashboard-header.tsx` — audited
  - [x] Let the popover header wrap (`flex-wrap` + `gap-y-1`, `min-w-0` title) and the “Mark all as read” button cap/wrap (`h-auto max-w-full whitespace-normal`) — with unread notifications at 320px/200% text the button previously overflowed to 411px (popover ends at 296px); it now wraps below the title inside the popover.
  - [x] Verify trigger + unread badge (aria-label always carries the count; badge caps at “9+”), popover sizing (`w-80` capped by `max-w-[calc(100vw-1rem)]` + collision padding; list scrolls within `35dvh`/`300px`), item layout (unread dot + `sr-only` “Unread:”, `wrap-anywhere` titles, truncated/clamped messages), loading and empty (“No notifications”) states, and Escape closing with focus returned to the trigger, at 320px and 768px through 200% text, light and dark.
  - [ ] Verify mark-as-read on item click, “Mark all as read” submit/pending/error states, and the load-error state end-to-end — demo notifications were only toggled unread→read in the DB (restored) to reach the unread header state; real submissions were not exercised to avoid irreversibly mutating demo notification read state (error state needs a forced API failure).

---
