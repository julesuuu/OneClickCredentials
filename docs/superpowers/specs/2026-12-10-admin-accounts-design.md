# Admin Accounts Design

## Intent

Give registrar staff one admin page where they can find any account — student, admin, banned, or half-registered — and act on that one person: promote or demote, ban or unban, impersonate to reproduce a problem, revoke sessions, create a login, or delete an account. Today the Better Auth admin backend exists but has no UI, so promoting an admin means editing the database directly, and the only people directory (`/admin/students`) is a read-only remnant of the retired enrollment-verification queue.

## Goals

- Add a **Accounts** page to the admin area, in the sidebar, guarded to admins like every other admin page.
- Fold the student directory into it: searching students by name, email, or student number keeps working, with course, year level, profile-completion status, and links to the person's document requests preserved.
- Support acting on one person from a detail view: promote/demote, ban/unban with reason and optional expiry, impersonate (and a clear way back), revoke all sessions, delete.
- Support creating a login from the page (name, email, temporary password) with **no role choice**: every created account starts as a regular user, and admin is granted only through the separate Promote action.
- Make dangerous actions hard to fat-finger: confirmations everywhere, a typed confirmation for deletion, and lockout guardrails (never yourself, never the last admin).

## Non-goals and anti-goals

- No bulk actions (no multi-select ban/promote/delete).
- No editing of student profile fields here; students own their profile through onboarding, exactly as today.
- No new roles. There are only two account kinds in the data: `admin` and regular user. "Student" is not a role — it is a regular user who has a student profile.
- No role at signup or at creation, and no email-invite flow. Self-signup stays regular-user only, as today.
- No resetting an existing user's password from this page in v1 (creation sets a temporary password; existing password recovery uses the existing forgot-password flow).
- No new audit-log system in v1. Ban reason/expiry live on the user record, and impersonation sessions already record `impersonatedBy`.
- Anti-goal: a second people directory beside Students that drifts out of sync with the first.

## Current state (evidence)

- Better Auth `admin()` is enabled server-side (`src/lib/auth.ts`) and `adminClient()` client-side (`src/lib/auth-client.ts`); installed version is better-auth 1.5.6. No UI calls any admin endpoint yet.
- Verified endpoints in the installed plugin: `listUsers`, `createUser` (email, name, optional password/role/data), `setRole`, `banUser` (optional `banReason`, optional `banExpiresIn`), `unbanUser`, `impersonateUser` / `stopImpersonating`, `revokeUserSessions`, `removeUser`, `setUserPassword` (excluded in v1, above).
- The plugin itself refuses ban-yourself and remove-yourself, and refuses impersonating admins by default (`allowImpersonatingAdmins` is not set). It does **not** protect the last admin from demotion — that guardrail is ours.
- `listUsers` can only search `name` or `email`. Searching by student number — which today's lookup supports — requires a Prisma query joining `User` and `StudentProfile`, so the list cannot come from `listUsers` alone.
- Schema already has everything needed; no migration is expected: `User.role`, `User.banned`, `User.banReason`, `User.banExpires`, `User.twoFactorEnabled`, `Session.impersonatedBy`. Deleting a user cascades to their student profile, document requests (and their payments/appointments), accounts, sessions, passkeys, and two-factor rows.
- `/admin/students` today: read-only table of `StudentProfile` rows (loads all, filters in the browser), not in the sidebar, reached from the dashboard lookup (`AdminLookup`) and the activity feed. `?student=<profileId>` shows that student's requests. It cannot list admins, banned users, or users without a completed profile.
- Admin pages sit behind the `role === "admin"` check in the admin layout. Non-admin role value is `user` (see seed); admins have no student profile.

## Approaches considered

**A. Fold Students into a new Accounts page (selected).** One page, route `/admin/accounts`, listing all accounts (user + profile where present), with the student directory's information absorbed and old `/admin/students` links redirected. One search, one place to act. Cost: the list query must join users and profiles, and deep links need compatibility.

**B. Keep Students separate, add a Accounts page beside it (rejected).** Two directories to search and keep in sync; the Students list still cannot see admins or banned accounts, so staff would bounce between pages mid-task.

**C. Admins-only management page (rejected).** Clean for "make another admin," but it cannot ban, impersonate, or create student logins — most of the point of the page. The confirmed main job is acting on one person of any kind.

A role selector inside the create form was also considered and rejected by the user: creation (making a login) and privilege escalation (making an admin) stay separate, deliberate steps.

## Selected design

### Navigation and routes

- New sidebar item **Accounts** in the Workspace group of `src/components/admin-sidebar.tsx`, pointing to `/admin/accounts`. Breadcrumb label `Accounts` in the admin header.
- `/admin/students` must not break: it redirects into the Accounts page, and a `?student=<profileId>` deep link lands with that person found/open. Internal links (dashboard lookup, activity feed) are updated to the new route; the redirect is the safety net for anything missed. Mechanism (redirect component, param translation) is the builder's choice within that observable requirement.

### Finding a person (first viewport)

Operate-mode, search-first, following existing admin patterns (compact controls, flat card, skeleton loading):

- A search field matching **name, email, or student number**, queried server-side with pagination — never loading every account into the browser as the current Students page does. Page size is the builder's choice.
- Filters exposing at least these cuts: type (Admins / Students / No profile yet), banned, and incomplete profile. Control shape (chips/selects) is the builder's choice; cuts may combine sensibly.
- Table columns: Person (name with email beneath), Type badge, Student (number · course · year level, or `—`), Profile (Complete / Incomplete / `—`), Status (Active, or Banned with reason/expiry visible in detail), Joined date. Derived Type: `role === "admin"` → Admin; else profile exists → Student; else Regular user.
- Status is always written in words inside its badge, never color alone. Dates and student numbers use the mono/tabular treatment from `DESIGN.md`.
- The single Registrar Orange element on the page is the **Create account** button (Signal Rule). Row click opens the person detail.

### Person detail

A dialog following the existing request-record dialog pattern, grouped by risk:

- **Account:** name, email, email-verified state, joined date, two-factor state where available.
- **Student profile** (when one exists): student number, course, year level, profile status, and links to the person's document requests (the useful part of the old `?student=` view). No profile → say so plainly instead of showing blanks.
- **Role:** current kind, with Promote (regular → admin) or Demote (admin → regular) behind a confirmation that states the consequence. Demote is disabled, with a written reason, for your own account and for the sole remaining admin.
- **Access:** Ban opens a small form — reason (optional free text, stored and shown back) and expiry (including "no expiry"; presets such as 7/30 days are the builder's choice). Banned accounts show Unban, plus the reason and expiry date/time.
- **Session:** Impersonate (disabled for admin accounts, with the reason written out — the plugin forbids it by default), and Revoke all sessions behind its own confirmation, kept separate from ban and delete.
- **Danger zone:** Delete account, visually separated at the bottom, requiring the user to type the account's email to confirm. The warning must state plainly that deletion is permanent and removes the login, student profile, and document requests with it.

After impersonating, the admin lands in the app as that person. A clear, visible way back via stop-impersonating must exist and be discoverable while impersonated — the builder must verify how the plugin's admin-session cookie restores the admin session and where that affordance lives (it may need to exist outside this page).

### Create account

- Dialog with name, email, and temporary password. **No role field.** The account is created as a regular user; a created student completes their school profile in onboarding afterward, like any self-registered student.
- On success, show the new account (open its detail or highlight its row) so an intended promotion is one obvious next click — Promote remains a separate, deliberate step.
- Duplicate-email and validation errors surface as readable messages, not raw API errors.
- Builder must verify in the plan how a created account signs in with its temporary password given `requireEmailVerification` is on for email/password today, and resolve that explicitly — shipping created logins that cannot sign in is a failure.

### Actions and API mapping

Mutations go through the already-enabled Better Auth admin plugin (`authClient.admin.createUser / setRole / banUser / unbanUser / impersonateUser / stopImpersonating / revokeUserSessions / removeUser`), whose endpoints enforce admin server-side. The list/search query is a server action using Prisma (`requireAdmin()`), joining users and profiles, because student-number search and profile fields are not available from `listUsers`. If the plan finds a blocker, server-side `auth.api` calls are an acceptable equivalent — but enforcement must never be client-only. Successful mutations toast (sonner, as elsewhere) and invalidate the list query.

### Guardrails

- The plugin already blocks banning or removing yourself and impersonating admins; the UI mirrors those blocks with written reasons rather than letting errors surprise.
- Ours to add: cannot demote yourself; cannot demote, ban, or delete the last remaining admin (the sole-admin account is necessarily yourself, so the self-guards mostly cover this — the builder states the exact rule that falls out and tests it).
- Every destructive or privilege-changing action confirms; delete additionally requires typing the email.
- Errors from the plugin are shown readably; a failed action changes nothing silently.

### States and responsiveness

- Skeleton table while loading; explicit empty state ("No users match") for search/filter results; error state with retry, matching other admin pages.
- Long names/emails truncate without breaking layout. On phones the table must remain usable (scroll or stacked rows are the builder's choice) with the established 44px touch minimum; desktop stays compact per `DESIGN.md`.
- No resting shadows on page cards; overlays (dialog) may shadow. No new colors — Registrar Orange only per the Signal Rule, destructive styling only for the danger zone.

## Constraints

- No schema migration expected; if the plan concludes one is needed, that is a signal to re-check this design before proceeding.
- Reuse shadcn/ui components, TanStack Query patterns, and `requireAdmin()`; strict TypeScript; no new dependencies expected.
- The admin layout's role guard remains the page-level protection; plugin endpoints provide the server-side enforcement for mutations.
- Student onboarding remains the only path that creates/edits a student profile.
- Keep copy in the plain, factual tone of the existing admin UI.

## Testing and verification expectations

- Unit tests (Vitest, offline) for extracted logic: account-type derivation (Admin / Student / Regular user), sole-admin and self-action guards, and search/filter query mapping.
- Manual verification on the dev server for each action end-to-end: create login and sign in with the temporary password; promote then demote; ban with expiry and unban; impersonate a regular user and stop impersonating; impersonate-an-admin is blocked; revoke sessions signs the user out; delete with typed confirmation removes the account; self/last-admin guards block with written reasons; `/admin/students` and `?student=` links land correctly; search by student number finds the person.
- `npm run lint` passes.

## What is left to the builder

- Exact list-query shape, pagination size, and filter-control design.
- Dialog vs. drawer for person detail, and all layout details within `DESIGN.md` (the world and direction are settled; this is an Operate surface, code-led).
- Ban expiry presets and whether reason is required in the form (stored either way; empty is acceptable).
- The stop-impersonating affordance mechanism, after verifying plugin cookie behavior.
- The created-account sign-in/email-verification resolution.
- The `/admin/students` redirect mechanism and link updates.
- Test placement following existing patterns.
