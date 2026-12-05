# Dashboard Hub Design

**Date:** 2026-12-04
**Branch:** `feat/dashboard-hub`
**Status:** Approved for planning

> **Current behavior:** see
> [Dashboard Hub — Current State](../../dashboard-hub-current-state.md).
> That document supersedes the details below where they differ.

## Context

The student dashboard currently has an overview page plus separate pages for
documents, requests, appointments, payments, notifications, and settings. The
overview duplicates information, and the sidebar exposes seven links for what
are really three concepts. Students also have no way to cancel an unpaid
application themselves.

The approved direction is a reference-style dashboard inspired by the NBI
clearance portal: a profile-first landing page, a short sidebar, and two
activity pages. The domain model stays unchanged; this is a routing, layout, and
student-action change.

## Goals

- Make `/dashboard` a read-only student profile page with an avatar upload.
- Reduce the student sidebar to Application, Transactions, and the legal pages.
- Rename student-facing Request to Application, Appointment to Transactions, and
  Settings to Profile.
- Consolidate payments, pickups, and cancellable applications into Transactions.
- Let students cancel an application only when it is unpaid and has no active
  pickup appointment.
- Keep the existing multi-document application stepper and payment rules intact.

## Non-Goals

- Renaming database models, tables, or the admin dashboard.
- Changing existing payment channel limits, booking windows, or status
  transitions, except for the new student cancellation.
- Adding an address or other new profile fields.
- Adding Contact Us or Account Security pages.
- Deleting historical applications or reusing reference numbers.

## Terminology

- **Application** is the student-facing name for a `DocumentRequest`.
- **Transactions** is the page that combines payments, pickup appointments, and
  cancellable unpaid applications.
- **Profile** is the student-facing name for the former settings area.
- **Pickup appointment** remains the label for the third stepper step; only the
  module/page is called Transactions.
- Internal identifiers (`DocumentRequest`, `Appointment`, `Payment`) do not
  change.

## Navigation

### Sidebar

The sidebar contains:

- **Application** → `/dashboard/applications`
- **Transactions** → `/dashboard/transactions`
- **Legal** group → `/privacy-policy`, `/terms-of-service`,
  `/data-protection`

The logo links to `/dashboard`. The user menu stays in the sidebar footer. The
main navigation group and its icons are removed. Legal links keep their current
active styling.

### Top bar

The dashboard header keeps its current structure: sidebar trigger, breadcrumb,
theme toggle, notification bell, and user button. The breadcrumb label map
becomes:

- `applications` → Applications
- `transactions` → Transactions
- `profile` → Profile
- `new` → New Application
- `onboarding` → Onboarding
- `verification` → Verification

For `/dashboard/applications/<id>`, the last segment is an opaque ID, so the
header shows “Applications” when the path starts with `applications` and the
second segment is not `new`. The home breadcrumb still reads “Dashboard”.

## Routes

### Canonical routes

| Route | Purpose |
|---|---|
| `/dashboard` | Profile overview |
| `/dashboard/applications` | Applications list |
| `/dashboard/applications/new` | New application form |
| `/dashboard/applications/[id]` | Application stepper |
| `/dashboard/transactions` | Payments, pickups, cancellable applications |
| `/dashboard/profile` | Edit profile |
| `/dashboard/payments/success` | Payment return page |
| `/dashboard/onboarding` | Onboarding |
| `/dashboard/verification` | Verification status |

### Redirects

Use Next.js `redirect()` from the old route files or a small redirect page. Keep
query strings where relevant, especially `?step=` on application detail and
`?paymentId=` on the success page.

| Old route | New destination |
|---|---|
| `/dashboard/requests` | `/dashboard/applications` |
| `/dashboard/requests/new` | `/dashboard/applications/new` |
| `/dashboard/requests/[id]` | `/dashboard/applications/[id]` |
| `/dashboard/appointments` | `/dashboard/transactions` |
| `/dashboard/appointments/new` | `/dashboard/applications` |
| `/dashboard/payments` | `/dashboard/transactions` |
| `/dashboard/documents` | `/dashboard/applications/new` |
| `/dashboard/settings` | `/dashboard/profile` |
| `/dashboard/notifications` | `/dashboard` |

`/dashboard/payments/success` is not redirected because it is the Xendit return
URL.

### File moves and redirect pages

The application flow is moved, not copied:

- Move the whole `dashboard/requests` tree to `dashboard/applications`
  (page, `[id]` stepper, `new` form, list component, actions, and flow actions).
- Recreate `dashboard/requests/page.tsx`, `dashboard/requests/new/page.tsx`, and
  `dashboard/requests/[id]/page.tsx` as redirect-only pages targeting the
  corresponding `/dashboard/applications` URL. The `[id]` redirect must forward
  `?step=` unchanged.
- Keep the document, notification, settings, appointment, and payment **action
  modules and list components** where they are useful, but replace each
  `page.tsx` with a redirect-only page per the table above.
- Keep `dashboard/payments/success/page.tsx` and the onboarding/verification
  pages as real pages.
- Remove the standalone appointment chooser (`dashboard/appointments/new` page
  and `EligibleRequestChooser`) and its `getEligibleRequests` action if nothing
  else uses them. `/dashboard/appointments/new` redirects to
  `/dashboard/applications`.
- The `RequestsList` component moves with the applications tree.
  `AppointmentsList` and `PaymentsList` may stay in their current folders and be
  imported by the Transactions page. Those folders redirect instead of rendering
  their old content.

## Dashboard Profile Overview

`src/app/(student)/dashboard/page.tsx` becomes the profile overview and
replaces the current stats/quick-actions/activity/balance dashboard.

### Data

Reuse the profile query behind the current settings page, extending its select
with any fields the overview needs. It must return:

- User: name, email, image
- Profile: full name, gender, birth date, phone number, LRN, student number,
  course, year level, verification status, decline reason

The layout already loads `isProfileComplete` for the global completion banner,
so the overview page does not query it again.

### Page states

- **No profile:** render a single centered card with the copy “Complete your
  profile to see your student information.” and a **Complete Profile** button
  linking to `/dashboard/onboarding`. Do not render the cards or avatar upload.
- **Profile exists:** render the header and all cards, even if
  `isProfileComplete` is false. The existing global `ProfileCompletionBanner`
  already prompts incomplete profiles and links to onboarding.
- **Declined verification:** when the profile is unverified and has a
  `declineReason`, show an alert above the cards: “Verification declined:
  <reason>.” The header badge reads Unverified.

### Header

- **Avatar:** a neutral empty silhouette (not initials) inside a circular or
  rounded-square frame, with a camera/upload overlay and a hidden file input.
- Choosing an image uploads it with the existing UploadThing `profileImage`
  endpoint, then calls `updateProfileImage` to store `User.image`. Show a
  spinner/disabled state while uploading and an error toast on failure. On
  success, refresh the page.
- Name, verification badge, student number, and email.
- Actions:
  - **New Application** → `/dashboard/applications/new`
  - **Edit Information** → `/dashboard/profile`

### Information cards

Read-only label/value rows, grouped as follows:

**School Information**

- Student number
- LRN
- Course
- Year level
- Verification status

**Personal Information**

- Full name
- Gender
- Birth date

**Contact Details**

- Email
- Phone number

No address field is added because the schema has none.

## Applications

`/dashboard/applications` reuses the current requests list with renamed copy:

- Heading “My Applications”
- CTA “New Application”
- Empty state “No Applications Yet”
- Columns and next-step logic unchanged
- Continue links target `/dashboard/applications/[id]`

`/dashboard/applications/new` and `/dashboard/applications/[id]` keep the
existing form, stepper, payment, and booking behavior. Only links, redirects,
revalidation paths, and user-facing “Request” copy change.

## Transactions

`/dashboard/transactions` is a server-rendered page with three stacked sections.

### 1. Unpaid applications

Shows applications the student can still cancel:

- Reference, document summary, total, created date
- A **Cancel application** button with a confirmation dialog

The section is hidden when there is nothing cancellable.

### 2. Payments

Reuses the current payments list, including cash receipt upload and online
payment actions. Copy changes from “request” to “application”. Successful
payment links return to the application stepper.

### 3. Pickup appointments

Reuses the current appointments list, including reschedule and cancel. Copy
changes where it refers to requests. The list’s “Book New Appointment” CTAs
(header and empty state) are replaced with “Choose an application”, linking to
`/dashboard/applications`; booking stays inside the application stepper. There
is no standalone booking chooser after this change.

## Student Cancellation

### Eligibility

A student may cancel an application only when all of these are true:

- The application belongs to the signed-in student.
- The application status is not `Completed`, `Rejected`, or `Cancelled`.
- No payment exists with status `Paid` or `Refunded`.
- No appointment exists with status `Scheduled`, `Completed`, or `No-show`.
  A `Cancelled` appointment does not block.

Cancel a pending pickup first, then the application becomes cancellable.

Put this rule in a pure helper, for example
`canCancelApplication({ requestStatus, paymentStatus, appointmentStatus })` in
`src/lib/application-rules.ts`, so it can be unit tested and reused by both the
query filter and the server action.

### Server action

Add `cancelApplication(requestId)` to the student application actions.

Behavior:

1. Require a student session and load the application with its payment and
   appointment, restricted to the signed-in user.
2. Look up the student profile ID for notifications. If it is missing, throw
   “Student profile not found” before any mutation.
3. Verify `canCancelApplication`. Throw a clear error if not allowed.
4. If the payment has a `providerCheckoutId`, best-effort cancel the Xendit
   session.
5. In a transaction:
   - Re-check the eligibility inside the transaction to avoid races.
   - Set the application status to `Cancelled`.
   - If a payment exists with status `Pending` or `Failed`, set it to
     `Cancelled` and record a `CANCELLED` payment event with actor type
     `Student`, source `student_flow` (an existing `PAYMENT_EVENT_SOURCES`
     value), and the reason “Cancelled by student”.
   - Create an in-app notification titled “Application Cancelled”, type
     `CANCELLED`, `relatedEntityType` `document_request`, and
     `relatedEntityId` set to the application ID so
     `getNotificationUrl` links to `/dashboard/applications`.
6. Revalidate `/dashboard`, `/dashboard/applications`, and
   `/dashboard/transactions`.
7. Return `{ success: true }`.

No schema migration is needed because `DocumentRequest.status` is a string.

### UI behavior

- Confirmation dialog names the reference number and warns that the action
  cannot be undone.
- The button shows a pending state and disables while the action runs.
- On success, show a toast and refresh the page data.
- On failure, show the server error message.

## Profile Edit

`/dashboard/profile` hosts the current profile form, renamed from Settings:

- Heading “Profile”
- Subtitle about managing personal information
- Save and Cancel validation behavior unchanged. On a successful save, show the
  toast and then navigate to `/dashboard` (a deliberate change from the current
  stay-on-page behavior). Cancel still resets the fields without leaving the
  page.
- Avatar upload stays available on the overview; the edit form continues to
  show the current image or placeholder

## Data Model

No schema changes.

- `DocumentRequest.status` gains the value `Cancelled`.
- The existing `Payment.status` `Cancelled` value is reused.
- No new tables, columns, or counters.
- Cancelled applications keep their reference number and items for history.

## Error Handling and Edge Cases

- **No profile:** the overview shows the onboarding prompt. Transactions
  requires a student session and redirects to `/dashboard/onboarding` when no
  profile exists. The existing layout guard still redirects admins to `/admin`
  and signed-out visitors to sign-in.
- **Already cancelled:** action re-check rejects it; UI no longer offers cancel.
- **Paid or refunded:** no cancel button; server action rejects.
- **Active appointment:** no cancel button; server action rejects.
- **Race between cancel and payment:** transaction re-check rejects the cancel
  if the payment became paid in the meantime.
- **Xendit cancellation failure:** log it and continue; the application is still
  cancelled locally and the webhook status is ignored by the paid checks.
- **Upload failure:** toast, keep the old avatar, do not block profile edits.
- **Unknown tab/route:** no tabs exist, so no clamping is needed. Unknown routes
  still 404.

## Admin Impact

Student cancellations must not break the admin queue:

- Add `Cancelled` to both admin status badge maps
  (`RequestsManager.tsx` and `RequestDetailDialog.tsx`) and to the request
  filter options.
- The existing next-action map returns `null` for `Cancelled`, so no action
  button appears.
- Admin actions must not transition a `Cancelled` application back to an active
  status; keep the current behavior that only known statuses are offered.
- Admin labels and routes remain unchanged.

## Redirects in Links, Emails, and Notifications

Update all student-facing destinations:

- `src/lib/notifications.ts`: payments → `/dashboard/transactions`,
  document requests → `/dashboard/applications`, appointments →
  `/dashboard/transactions`.
- `src/lib/email.ts`: Ready link →
  `/dashboard/applications/<id>?step=appointment`; default →
  `/dashboard/applications`.
- Admin and student notification action paths for new applications →
  `/dashboard/applications/new`.
- Payment success/cancel URLs: success stays, cancel returns to the application
  stepper.
- Any remaining `/dashboard/requests`, `/dashboard/appointments`,
  `/dashboard/settings`, `/dashboard/payments`, `/dashboard/documents`, or
  `/dashboard/notifications` string in student UI or notifications is updated or
  intentionally redirected.
- Student-facing status emails, payment notifications, and their subjects rename
  Request to Application. Admin-facing copy is unchanged. Update the email
  tests that assert subjects and bodies.

## Testing

Automated:

- Unit tests for `canCancelApplication` covering: unpaid/no appointment,
  paid, refunded, scheduled appointment, cancelled appointment, terminal request
  statuses.
- Unit tests for the cancellation action with mocked Prisma: success, ownership
  rejection, paid rejection, active-appointment rejection, payment cancellation
  and event recording.
- Update existing tests that assert student URLs or “Request” copy.
- `npx tsc --noEmit`, `npm test`, `npm run lint`, `npm run build`.

Manual:

- Dashboard loads with an empty avatar; upload changes it everywhere.
- Info cards show school, personal, and contact data.
- Sidebar shows only Application, Transactions, and Legal.
- Renamed routes work and old URLs redirect.
- Applications list, new application, and stepper behave as before.
- Transactions shows unpaid applications only when cancellable.
- Cancel succeeds for unpaid/no-appointment; fails for paid and for an active
  appointment.
- Payments and pickup booking still work end to end.
- Admin queue shows Cancelled and offers no action.

## Rollout

- Build on `feat/dashboard-hub` branched from `feat/request-flow`.
- Ship as one change set because the redirects, renames, and layout are
  interdependent. The implementation plan may still phase the work into
  routing/layout, profile overview, and transactions/cancellation.
- No database migration or data backfill.
