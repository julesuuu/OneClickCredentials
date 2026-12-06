# Appointment Demand Warning Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Help students choose a less busy pickup window without restricting booking.

**Architecture:** Extend the existing student availability lookup with aggregate demand flags. Both forms use the same flags and message; booking mutations stay unchanged.

**Tech Stack:** Next.js, TypeScript, Prisma/PostgreSQL, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-06-appointment-demand-warning-design.md`

## Global Constraints

- Mark a date's AM or PM window busy at **15 or more** `Scheduled` appointments.
- Count pickups, not documents. No stored counter, migration, polling, or admin setting.
- Copy: “This pickup window is busy. You can still book it, or choose another time.”
- Preserve open-date rules, permissions and submission behavior.

## Review Focus

- Exactly 14, 15 and 16 appointments produce quiet, busy and busy respectively.
- Busy mornings do not affect afternoons or other dates.
- Cancellations and reschedules are reflected on the next availability load.
- Closed dates stay unavailable; open dates with no appointments stay selectable.
- Both forms clear stale warnings when the selection changes and allow busy bookings.

---

### Task 1: Include demand in student availability

**Files:** Modify `src/app/(student)/dashboard/requests/flow-actions.ts`; create `src/app/(student)/dashboard/requests/flow-actions.test.ts` (or extend it if present).

**Interface:** `getAvailableAppointmentDates(): Promise<Array<{ date: string; busySlots: string[] }>>`. Preserve date keys and ordering. An empty `busySlots` means neither window is busy.

- [ ] Add a mocked-action Vitest case `flags scheduled pickups by open date and time slot`. With open dates A, B, C and grouped counts A/AM=15, A/PM=14, B/PM=16, assert `expect(rows.map(r => r.busySlots)).toEqual([["AM"], ["PM"], []])`. Assert the group query filters on `status: "Scheduled"` and only the returned open dates, groups by date and time slot, and counts appointment rows. A second call returning A/AM=14 must clear that flag.
- [ ] Run `npm test -- flow-actions.test.ts`; expect failure on the missing flags.
- [ ] Keep the student guard and existing open-date lookup. For nonempty results, use one Prisma `appointment.groupBy` query with `_count: { _all: true }`. Match groups by the existing `formatDateKey`, returning only busy slot names. An empty open-date list returns `[]`.
- [ ] Rerun the focused test; expect pass. Run `npm run lint`, then commit `feat: include busy pickup windows in availability`.

### Task 2: Show the advisory in both forms

**Files:** Modify `src/app/(student)/dashboard/requests/[id]/AppointmentStep.tsx` and `src/app/(student)/dashboard/transactions/RescheduleDialog.tsx`; create `src/components/appointments/pickup-demand-note.tsx` for shared copy and display.

**Interface:** `PickupDemandNote({ busy }: { busy: boolean })`; select the date using the same local `yyyy-MM-dd` key each form already uses for submission.

- [ ] On the dev server, use an open test date with 15 scheduled AM appointments and a quiet PM. Confirm neither form currently shows the specified note for AM.
- [ ] Retain the enriched availability rows in both forms. Preserve existing calendar enablement and loading behavior. Render the shared inline note near the slot selector when the selected date's `busySlots` includes the selected slot; use a polite live region for selection changes.
- [ ] In both forms, select AM, then PM, then another date. Expect the exact note only for busy selections. Submit a busy booking and a busy reschedule with eligible test requests; both must succeed. Check the next availability load after moving or cancelling the fifteenth pickup: the old window clears and the destination reflects its new count. Check that closed dates remain disabled.
- [ ] Run `npm test` and `npm run lint`; expect success. Commit `feat: show pickup demand when booking or rescheduling`.
