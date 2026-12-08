# Desktop Registrar Workspace Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let staff find a student, process a request and answer pickup questions without repeating searches.

**Architecture:** Keep the Next.js admin routes and existing mutations. Make Requests the home of the three queues; use URL state for views, filters and selected records, and fetch full record details only when opened. Today and Appointments link into the same workspace.

**Tech Stack:** Next.js App Router, TypeScript, Prisma/PostgreSQL, React Query, shadcn/ui, Tailwind and Vitest.

**Spec:** `docs/superpowers/specs/2026-12-08-admin-workspace-design.md`

## Global Constraints

- Desktop first; no mobile-specific redesign or student-flow changes.
- Keep existing admin authorization, payment and status rules, confirmations, notifications, and student flows.
- Keep existing admin bookmarks and status-filter links working, including `/admin/payments`.
- Use Manila local time for today's pickups. Use labeled controls, visible focus, and status text independent of color.

## Review Focus

- An old Payments bookmark with `status=Paid` must filter payment status, never request status (task 1).
- A payment confirmed by another staff member must not leave stale evidence or enable a duplicate confirmation (task 2).
- A student with no requests must be findable without matching another student of the same name (task 3).
- Back from a booking's request must restore the selected booking and schedule filters (task 4).
- Midnight in Manila, earlier time slots, and non-scheduled bookings must not put the wrong pickup at the top (task 5).

---

Paths below are relative to `src/app/(admin)/admin/` unless they start with `src/`. Commit each completed task on the feature branch after lint and its checks pass.

### Task 1: Bring the three queues under Requests

**Files:** `requests/page.tsx`, `requests/RequestsManager.tsx`, `payments/page.tsx`, `payments/PaymentsManager.tsx`; create `requests/workspace-links.ts` and `requests/workspace-links.test.ts`.

**Interface:** `/admin/requests?view=all|review|history&status=…&q=…&request=…`. Default `all`; `review` always means payment status `Pending`. `legacyPaymentHref(status?: string): string` maps old bookmarks to the workspace.

- [x] Pin `expect(legacyPaymentHref("Paid")).toBe("/admin/requests?view=history&status=Paid")`; test pending → review, no filter → history, and old request status links → All requests.
- [x] Run `npm test -- workspace-links.test.ts`; verify missing implementation fails.
- [x] Implement URL parsing and legacy redirect. Render the existing request or payment list for the selected view; keep payment-specific search, filters and columns. Load only the active list, and guard every workspace data entry point with `requireAdmin()`, including `getAllRequests()`.
- [x] Run the focused tests and open the three views, refresh and use Back; the same view and valid filters should return. Commit `feat: group registrar queues under requests`.

### Task 2: Inspect and act on one request without losing the queue

**Files:** `requests/actions.ts`, `requests/actions.test.ts`, `requests/RequestsManager.tsx`, `requests/RequestDetailDialog.tsx`, `payments/PaymentsManager.tsx`, `payments/PaymentDetailDialog.tsx`; create `requests/RequestRecordPanel.tsx`.

**Interface:** `getAdminRequestRecord(requestId: string)` returns one guarded record or `null`, with student, items and prices, request status, nullable payment with uploads/events, and nullable appointment with booking ID. Select by request ID from all three queues.

- [x] Extend mocked action tests: denied access never calls Prisma; an authorized historical request with `payment: null, appointment: null` still returns its documents. Run `npm test -- requests/actions.test.ts` and verify new cases fail.
- [x] Implement the detail query and a centered two-column dialog with sticky actions, reusing the existing request/payment detail content and mutation handlers. Render explicit missing-record, no-payment, no-booking and load-error states. Keep rejection reasons, refund confirmation, payment history and receipt links; link a booking to `/admin/appointments?booking=<id>`.
- [x] Keep the list mounted behind the dialog. Refresh detail, queues and Today after mutations. On a stale transition, show the existing error and refetch before re-enabling eligible actions. Restore focus to the invoking row, next surviving row, or empty-list heading.
- [x] Run focused tests; manually confirm a payment from a filtered list, including its last row. With two sessions viewing the same record, a stale confirmation must not produce two successful transitions. Verify scroll, keyboard focus and filters. Commit `feat: review request and payment in one record`.

### Task 3: Find a student or request from Today

**Files:** `students/actions.ts`, `students/page.tsx`, `page.tsx`; create `lookup/actions.ts`, `lookup/actions.test.ts`, `lookup/AdminLookup.tsx`.

**Interface:** `searchAdminWorkspace(query: string): Promise<Array<{kind: "student" | "request"; id: string; label: string; description: string}>>`. Student IDs are profile IDs. `/admin/students?student=<id>` shows that student's existing directory information and request links.

- [x] Test blank input returns `[]`, denied access reads no records, and a matching student with no requests returns a student result with their own ID. Run `npm test -- lookup/actions.test.ts`; verify failure.
- [x] Add guarded, bounded queries: search profile name/number/email and request reference; return at most ten results per kind. Distinguish duplicate names with student numbers. Render labeled results and the directory link; guard against stale search responses replacing newer ones.
- [x] Add selected-student detail with links to `?view=all&request=<id>` under Requests. Preserve directory search and provide explicit empty and missing-student messages.
- [x] Run focused tests. From Today, find two students sharing a name and a request by reference using only the keyboard. Commit `feat: add registrar student and request lookup`.

### Task 4: Preserve schedule context across request inspection

**Files:** `appointments/page.tsx`, `appointments/AppointmentsManager.tsx`, `appointments/AppointmentDetailDialog.tsx`, `appointments/actions.ts`, `availability/page.tsx`, `availability/AvailabilityManager.tsx`.

**Interface:** `/admin/appointments?booking=<id>&date=YYYY-MM-DD&status=Scheduled&q=…` supports optional filters and direct booking selection. Move Availability to Setup as a standalone configuration page, linked from Appointments.

- [x] Establish the failing walkthrough: apply a schedule filter, open a booking, inspect its request, then use Back. Expect the same booking, filter and schedule position.
- [x] Bind booking selection, search and date/status to URL state. Use stable booking/request IDs; provide a clear missing-booking state. Keep existing status actions, cancellation reasons and availability controls.
- [x] Repeat the walkthrough from the schedule and from a request deep link; update availability and verify the schedule remains usable. Commit `feat: connect appointments to request records`.

### Task 5: Prioritize today's work and simplify navigation

**Files:** `actions.ts`, `page.tsx`, `loading.tsx`, `NeedsAttention.tsx`, `src/components/admin-sidebar.tsx`, `src/components/admin-header.tsx`; create `today-pickups.ts`, `today-pickups.test.ts` and `error.tsx`.

**Interface:** retain the dashboard's Pending request, Ready request, Pending payment and Scheduled-today predicates. `upcomingToday(bookings, now)` accepts dated scheduled slots and an explicit instant; return only remaining slots for the Manila date in chronological order, using existing appointment slot definitions.

- [x] Test one minute before/after Manila midnight, non-scheduled bookings, earlier slots and out-of-order input. Run `npm test -- today-pickups.test.ts`; verify failure.
- [x] Replace the single next-appointment query with today's scheduled bookings, including IDs and display names. Use the full day's count for the schedule link and only remaining slots for the preview. Link each attention count to its exact filter. Give load failures a retry action instead of reporting a clear queue.
- [x] Put lookup first, attention and pickups side by side, and activity/totals below. Change daily navigation and breadcrumbs to Today, Requests, Appointments. Put Document types and fees under Setup; collapse legal links into one keyboard-accessible Policies control. Keep the directory reachable beside lookup.
- [x] Run `npm test`, `npm run lint`, and `npm run build` with the project's configured environment. On desktop, complete all four spec walkthroughs, inspect loading/empty/error states and test focus return. Verify existing student Transactions still opens its request detail. Commit `feat: prioritize daily registrar work on desktop`.
