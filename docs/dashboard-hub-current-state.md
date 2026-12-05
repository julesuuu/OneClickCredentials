# Dashboard Hub — Current State

**As of:** 2026-12-05
**Branch:** `feat/dashboard-hub`

This document records what the branch does now. Where it differs from
[the dashboard hub design](superpowers/specs/2026-12-04-dashboard-hub-design.md)
or [the appointment flow design](superpowers/specs/2026-11-29-request-payment-appointment-flow-design.md),
this document wins. Those specs stay as design history.

## Student navigation

| Route | Purpose |
| --- | --- |
| `/dashboard` | Profile-first landing page |
| `/dashboard/applications` | Redirects to `/dashboard/applications/new` |
| `/dashboard/applications/new` | Start a document application |
| `/dashboard/applications/[id]` | Payment and pickup steps for one application |
| `/dashboard/transactions` | Track submitted applications |
| `/dashboard/onboarding` | Three-step profile setup |
| `/dashboard/profile` | Profile details and profile photo |
| `/dashboard/verification` | Redirects to `/dashboard` |

Legacy `/dashboard/requests`, `/dashboard/documents`, and
`/dashboard/appointments` paths redirect to the routes above.

## Onboarding

- Personal details → school information → review and finish.
- Progress indicator, inline field validation, centered Back/Continue controls.
- The profile is created or updated on final submit, not on page load.
- No enrollment file, admin approval, or waiting period is required.
- Account email verification, sign-in, and profile photo uploads are unchanged.

## Transactions

Each submitted application appears once, showing its documents, reference
number, current stage, payment, and pickup.

- Progress: Submitted → Processing → Ready for pickup → Completed.
- Ordering: Ready for pickup, then Processing, then Submitted, then history
  (completed, rejected, cancelled). Newest submission first within each group.
- Payment and pickup stay attached to their application. A booked pickup does
  not imply the documents are ready, and cash chosen at pickup is not paid yet.
- **Cancel application** and **Cancel pickup appointment** are separate actions,
  each with a confirmation. Cancelling a pickup keeps the application active.
- A request can only be completed after its payment is marked **Paid**.

## Enrollment verification retired

- Students no longer submit proof of enrollment or wait for approval.
- Verification badges, decline notices, and the verification status page are
  gone. Old verification notifications lead to the dashboard.
- `/admin/students` is a searchable student directory showing course, year,
  email, and profile-completion status — not an approval queue.
- Admin activity and dashboard stats use profile completion instead of
  verification status.

## Payment receipts retired

- Students no longer upload, replace, or view payment receipts.
- The `paymentProof` upload endpoint is removed.
- Admins can still view historical receipt files from **Admin → Payments**.

## Pickup booking

- Students can book a pickup for **today** when an admin has opened that date.
- The bookable window is today through 90 days out.
- Admins can open same-day dates in **Admin → Appointments → Availability**.

## Data and migrations

- `documentRequest.submitToken` is added by
  `20261205090000_add_document_request_submit_token`; it was missing from the
  earlier migrations and is required by the application flow.
- No historical rows or uploaded files were deleted by these changes.
- Existing profiles, applications, payments, and appointments are preserved.

## Verification

- 157 unit tests pass, including onboarding without an upload, tracker
  ordering, and same-day booking.
- The production build passes.
- Mobile onboarding and the transactions tracker were checked in Chromium at
  mobile and desktop widths. The authenticated student/admin flow was exercised
  against the reset database.

## Out of scope

- Document application rejection and its decline reasons are unchanged.
- Better Auth email verification, OTP, two-factor, and passkeys are unchanged.
- Admin approval of document applications and payment verification remain.
