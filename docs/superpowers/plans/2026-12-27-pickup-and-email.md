# Pickup and registrar feedback implementation plan

**Goal:** Save the time students select and tell registrars when a saved
change still needs email follow-up.

**Architecture:** Use native radio inputs in the existing pickup labels.
Keep the controlled value and the shared Radix components elsewhere.
Return a typed email outcome from the request actions after commit.

**Tech stack:** Next.js, React, TypeScript, TanStack Query, Vitest, Chromium.

**Spec:** [P1 remediation](../../remediation-plan.md)

## Constraints and review focus

Use synthetic browser data and stub email delivery. Keep the existing
AM default. Check rapid key release, rescheduling, reopening an existing
booking, uncertain email acceptance and payment-only actions. No schema
change, automatic retries or shared database writes.

## 1. Pickup

- [x] Reproduce Right Arrow followed immediately by keyup in Chromium.
  Verify the focused and checked options, summary, submitted slot and
  saved appointment all agree. Repeat with Left Arrow and Space.
- [x] In `src/components/appointments/pickup-slot-picker.tsx`, group the
  native inputs by a unique name. Preserve disabled state and visible focus.
  Check both booking and rescheduling.
- [x] In `src/app/(student)/dashboard/requests/[id]/AppointmentStep.tsx`,
  focus the result heading after a successful booking only. Verify Tab
  reaches Manage pickup and opening an existing booking leaves focus alone.

## 2. Registrar feedback

Files under `src/app/(admin)/admin/requests/` unless specified.

- [x] In `actions.test.ts`, cover successful acceptance, refusal, timeout,
  missing configuration and unchanged status for the applicable actions.
  Assert one transaction and at most one send for each change.
- [x] In `src/lib/email.ts` distinguish a skipped send from a provider
  error without parsing text. In `actions.ts` return `emailSent` plus an
  outcome for status changes and rejections. Keep provider details private.
- [x] In `RequestRecordDialog.test.tsx`, verify distinct messages for each
  outcome and the generic payment success message. In `RequestRecordDialog.tsx`
  preserve the action return value. Warn on skipped or unconfirmed sends
  while making clear that the record was saved.
- [x] Run `npm test`, `npm run lint`, `npx tsc --noEmit` and `npm run build`.
  Record browser results separately from physical keyboard and screen reader checks.

## Verification results

27 December 2026: 1,089 tests passed across 84 files. Lint, TypeScript and
the production build passed. The existing Vitest configuration warning remains.

- A temporary component harness reproduced PM focus with AM submitted
  in Chromium before the fix. Afterwards the checked radio, summary,
  submitted arguments and result agreed on PM. Tab from the focused result
  heading reached Manage pickup. Existing bookings did not take focus.
  Rescheduling also submitted PM after explicit Space selection.
- The first Firefox automation session lost document focus, so its keyboard
  results were inconclusive. Four focused Firefox runs passed the sequence:
  select date, Tab, Right, Left, Right, Tab, Enter, then Tab to Manage pickup.
- Browser actions captured arguments locally. A separate test replayed the
  Chromium submission through `createAppointment` on disposable PostgreSQL
  with all 31 migrations, stubbed identity and mail. It stored the selected
  date and PM slot and created one notification.
- The temporary browser and database harnesses were removed. The offline
  suite covers radio markup, action results and feedback. Physical keys,
  screen readers and deployed delivery still require verification.
