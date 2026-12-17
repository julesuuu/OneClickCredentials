# Admin Dashboard Lookup + 3-in-1 Record Card

Date: 2026-12-17
Status: Approved
Surface mode: Operate (admin workspace; mostly desktop, mobile usable)

## Intent and why

The global find bar in the admin header (`AdminSearch` in `AdminHeader`) sits
at the very top on desktop and collapses to a boxed icon next to the sidebar
trigger on mobile. It reads as off: it is a global jump tool that looks like a
page filter, competes with the per-page search fields, and on mobile puts two
unlabeled square icons side by side.

Admins still want a quick lookup when they land on the admin workspace. Move
that lookup to the Dashboard, where they arrive, and have a selected result
open a single **3-in-1 card** (Account / Requests / Appointments) so they can
toggle between that student's records without leaving the Dashboard.

## Goals

- Remove the find bar and mobile search sheet from `AdminHeader`; header goes
  back to sidebar toggle, theme toggle, and account.
- On the Dashboard (above "Needs attention"), a find input searches students,
  requests, and appointments. Typing lists compact result rows: student name
  and number, request reference and status, or appointment with student and
  date.
- Clicking any result opens one inline card on the Dashboard with tabs
  **Account | Requests | Appointments** for that student, headed by name and
  student number, with a close button.
- The card opens on the tab matching the clicked result (student → Account,
  reference → Requests, appointment → Appointments); all three tabs remain
  available for toggling.
- Clicking a request or appointment result resolves its owning student so all
  three tabs belong to one person.
- Tab bodies reuse the existing detail content/loaders: account detail,
  request record + payment details, appointment details.
- Respective pages keep their own dialogs and their own in-page search fields
  unchanged.

## Non-goals / anti-goals

- No separate mobile layout or mobile-specific navigation; admins mostly use a
  desktop.
- No changes to per-page search/filter behavior or to the record dialogs on
  Requests, Accounts, and Appointments pages.
- No mutations inside the lookup card. It is for lookup; editing and status
  actions stay on the record's own page (card links out to it).
- No command palette, keyboard shortcut system, or sidebar search.
- No new authorization model.

## Constraints

- Design tokens only; works in light and dark themes.
- Admin-only: lookup server action stays behind `requireAdmin` and preserves the
  existing account visibility scope for student results.
- Touch targets at least 44px on phones.
- Mobile: same components stack in one column, full width; tab strip stays one
  row (compact padding) or scrolls horizontally if needed.

## Approaches considered

**A. Dashboard find + inline 3-in-1 card — chosen.** Matches how admins use
the workspace (land on Dashboard, look someone up), removes header noise, and
lets one card cover account, requests, and appointments with tabs.

**B. Move search into the sidebar.** Keeps it reachable from every page, but
feels off-putting inside navigation and competes with nav items; rejected.

**C. Dashboard card with tabs first, then search within the chosen type.**
Adds a click before searching and splits lookup by type up front; rejected —
search first, then toggle in the result card.

**D. Command palette (Cmd/Ctrl+K).** Different interaction model and more
scope than needed for a desktop admin tool; rejected.

## Flow and card spec

```
🔍 Find student, request, or appointment
   Student · Juan Dela Cruz · 2024-00123
   Request · REQ-2026-0042 · Pending
   Appointment · Juan Dela Cruz · Dec 18 · AM
        ↓ click one
┌──────────────────────────────────────────────┐
│ Juan Dela Cruz · 2024-00123             ✕    │
│ [ Account | Requests | Appointments ]        │
│ ──────────────────────────────────────────── │
│ tab body (reuses existing record details)    │
└──────────────────────────────────────────────┘
```

- Result rows are labeled by kind and selecting a row replaces the results list
  with the card (or sits under it); closing the card clears the selection.
  Changing the query returns to results.
- Card header: student/account display name, student number if any, and an
  "Open account" / "Open request" / "Open appointment" link to the record's
  own page.
- Account tab: account details as shown in the account dialog (email, type,
  verified, joined, status/ban state, profile info).
- Requests tab: that student's requests; selecting a request shows its record
  and payment details. When entered from a request result, that request is
  selected.
- Appointments tab: that student's appointments; selecting one shows its
  details. When entered from an appointment result, that appointment is
  selected.
- Loading, error/retry, empty, and "not found" states reuse the existing
  dialog patterns.
- Lookup action (`searchAdminWorkspace`) extended to return appointment hits
  and the owning user id for request/appointment hits, so the card can load
  all tabs. Results capped as today.

## Verification

- Header has no find field or mobile search icon on any admin page.
- Dashboard find finds by student name/number/email, request reference, and
  appointment (student/name/number or reference); clicking each opens the card
  on the matching tab with the same student's other tabs populated.
- Toggling tabs swaps the card body; close and new query behave as described.
- Mobile width (~360px): input, rows, card, and tabs usable, 44px targets,
  no horizontal page overflow.
- Per-page dialogs and searches unchanged; `/admin/requests`, `/admin/accounts`,
  `/admin/appointments` still open records via their query params.
- `npm run lint`, `npm test`, `npm run build`.

## Left to the builder

- Exact component split/file names and whether detail content is extracted
  from the dialogs into shared presentational pieces or rendered via thin
  wrappers.
- Whether the tab strip uses a new shadcn-style `Tabs` primitive or simple
  buttons with tab ARIA roles.
- Query keys and invalidation alongside existing `admin-record` /
  `admin-lookup` keys.
- How appointment matching is worded in the result row.
