# Student Account Settings Removal — Design

Date: 2026-12-20
Status: Awaiting partner approval

## Intent

Students currently have two conflicting identity-editing surfaces: the
workspace-native `/dashboard/profile` (split name fields → `fullName`,
photo, student details) and `/dashboard/security` (password/2FA), plus
the library-owned `/account/*` area (generic settings + security cards
editing the Better Auth login identity). The two name/email pairs never
sync (`updateProfile`/`submitOnboardingAction` write only
`StudentProfile`), and `/account/security` also exposes self-service
account deletion to students. Simplify students to one source of truth
per concern, inside their own workspace. Staff keep `/account/*`
unchanged — it is their only security surface.

## Goals

- Students cannot reach `/account/*`; old links redirect to the
  workspace equivalents.
- Student avatar menus (top-right header, sidebar footer) show only
  Sign out. No "Settings" entry.
- Sign-in email change remains self-service for students, relocated to
  `/dashboard/security`, and actually works (server-side it is
  currently disabled: `user.changeEmail` unset in `src/lib/auth.ts`).
- `user.name` always mirrors the profile's `fullName` for students:
  synced on onboarding submit and profile save, plus a one-time
  backfill for existing students.
- Students cannot delete their own account, including via direct API
  calls — policy denies it, not just UI hiding. Staff account removal
  is unaffected.

## Non-goals

- No change to staff `/account/settings` + `/account/security`, shell,
  or nav sections (`src/lib/account-shell.ts`).
- No change to `contactEmail` semantics: request/payment/appointment
  notifications still prefer it (`resolveRecipientEmail`); profile
  email ≠ sign-in email, labelled accordingly.
- Students lose the `/account/security`-only cards (Google linking,
  sessions list). Accepted.
- Public header (`PublicHeader`) keeps its default menu; a logged-in
  student's "Settings" click there lands on the redirect below.
  Cosmetic, accepted.

## Constraints

- `User.name` is a required Better Auth field (avatar, greetings,
  fallbacks) and cannot be deleted; it can only be kept in sync.
  `fullName` (first+middle+last) remains the student-record truth.
- Email change must be verified: the new address confirms via an
  emailed link before it becomes the sign-in email.
- Signup email verification uses OTP codes
  (`overrideDefaultEmailVerification`); enabling link-based
  `sendVerificationEmail` must not break that flow (verify in tests).

## Approaches considered

- **A (chosen):** Remove `/account/*` for students only, relocate
  sign-in email change to `/dashboard/security`, auto-sync
  `user.name` from profile, server-block student self-deletion.
- **B: Hide menu entries only.** Rejected — direct URLs and API calls
  still reach name/email editing and account deletion.
- **C: Remove all of `/account/*` including staff.** Rejected —
  largest change, and staff would need a new security surface built.

## Decided details

- **Menus:** `disableDefaultLinks` on the student `DashboardHeader`
  `UserButton`; a student-only opt-in prop threaded through
  `WorkspaceSidebar` for the footer button (admin/superadmin sidebars
  unaffected). Sign out remains.
- **Routes:** fresh-DB-role student hitting `/account/[path]`:
  `settings` → `/dashboard/profile`, `security` →
  `/dashboard/security`, others → `/dashboard`. Staff unchanged.
- **Email change:** render `ChangeEmailCard` on `/dashboard/security`
  only when the account has a credential provider (existing
  `hasPassword` computation); Google-only students don't see it.
  Server: `user.changeEmail.enabled = true` and
  `emailVerification.sendVerificationEmail` sends a new link template
  modelled on `src/components/emails/password-reset.tsx`
  (EmailLayout/EmailButton, greeting + confirm button + expiry meta).
- **Name sync:** onboarding submit and profile update also set
  `user.name = fullName`; one-time backfill copies `fullName` →
  `user.name` for all existing student profiles.
- **Deletion block:** `enforceAdminEndpointPolicy` self-delete branch
  denies role `user` (students), and the `user.delete` database hook
  is generalized so non-endpoint deletion paths are covered too
  (superadmin remains denied; admin self-service unchanged).

## Left to the builder

- Backfill mechanism (one-off script vs migration) and its tests.
- Email template copy/filename; confirm OTP-signup unaffected.
- Test placement: extend `auth-admin-policy.test.ts` for the delete
  deny; add sync coverage for onboarding/profile actions following
  repo patterns.
- Manual route checks: student redirects, menu contents, email-change
  happy path, staff `/account/*` untouched.
