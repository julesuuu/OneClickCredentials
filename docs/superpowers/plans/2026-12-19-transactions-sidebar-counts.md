# Transactions Sidebar Counts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the student Transactions sidebar row show what its ready count means and how many requests need payment.

**Architecture:** Calculate a numeric payment-due count in the student dashboard layout using the existing Transactions page predicate. Pass it to the student sidebar and add an optional badge label to the shared navigation item; the admin numeric badges remain unchanged.

**Tech Stack:** Next.js, TypeScript, Prisma, React, Vitest, React server rendering.

**Spec:** `docs/superpowers/specs/2026-12-19-transactions-sidebar-counts-design.md`

## Global Constraints

- No new routes or dependencies.
- Do not change payment eligibility or status semantics.
- Do not change the broader transactions page or its actions.
- Keep admin badges, navigation, and routes unchanged.
- Preserve a compact, non-alarming neutral status treatment.

## Review Focus

- Zero ready requests hide the ready badge; test via rendered sidebar output.
- Zero payment-due requests hide payment subtext; test via rendered sidebar output.
- Multiple payment candidates that fail the existing `pay` predicate must not count; keep the established predicate and test representative payment/action inputs if extracting a helper.
- Ready badge visual cap remains `99+`, but its accessible name describes the exact count and meaning; assert both.
- Admin's existing numeric badges do not gain the student-specific “ready” wording; assert through item rendering or preserve the generic badge path.

---

### Task 1: Count actionable payments and label the student ready badge

**Files:**
- Modify: `src/app/(student)/dashboard/layout.tsx`
- Modify: `src/components/app-sidebar.tsx`
- Modify: `src/components/workspace-sidebar.tsx`
- Modify: `src/components/workspace-sidebar.test.tsx`

**Interfaces:**
- `AppSidebar` replaces `hasPaymentDue: boolean` with `paymentDueCount: number`.
- `WorkspaceNavItem` gains optional `badgeLabel?: string`; when present, the rendered badge appends that label to its displayed count and has an accessible label using the exact count and label meaning. Generic numeric badges retain current behavior.

- [ ] **Step 1: Add failing sidebar render tests** for a student Transactions item with ready counts `0`, `3`, and `120`, with payment due counts `0` and `2`. Assert that `3 ready` is visible, `99+ ready` is visible for 120, the accessible badge label reflects the exact count and ready-for-pickup meaning, and payment subtext is omitted at zero and reads `2 payments due` at two.
- [ ] **Step 2: Run focused tests and confirm failure.** Run `npx vitest run src/components/workspace-sidebar.test.tsx`; expected: FAIL because the badge has no label and the student component accepts only a boolean payment status.
- [ ] **Step 3: Replace the boolean calculation** in the student layout with `paymentDueCount`, counting `paymentCandidates` using the existing `canStartCheckout(...) && !isPaymentStepComplete(...)` predicate. Pass the number to `AppSidebar`.
- [ ] **Step 4: Update `AppSidebar`** to accept `paymentDueCount: number`, set the Transactions badge label to `ready`, and show secondary text `N payments due` only when `paymentDueCount > 0`.
- [ ] **Step 5: Update generic sidebar badge rendering** to display `<count> <badgeLabel>` when a label is provided, retain the existing `99+` visual cap, and expose an accessible name with the exact count and meaning. Leave numeric admin badges unchanged.
- [ ] **Step 6: Run focused tests and confirm pass.** Run `npx vitest run src/components/workspace-sidebar.test.tsx`; expected: PASS for zero, positive, and capped count states.
- [ ] **Step 7: Run `npx eslint src/app/'(student)'/dashboard/layout.tsx src/components/app-sidebar.tsx src/components/workspace-sidebar.tsx src/components/workspace-sidebar.test.tsx`, `npm test`, `npx tsc --noEmit`, and `git diff --check`; expected: all pass.**
- [ ] **Step 8: Verify rendered desktop/mobile sidebar behavior in the browser.** Confirm the row remains legible, badge/subtext do not overlap, and the Transactions link continues to navigate correctly.
