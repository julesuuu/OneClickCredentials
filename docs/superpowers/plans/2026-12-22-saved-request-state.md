# Saved Request State Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the bare saved-request success text with a compact, accessible completion card that works on mobile and desktop.

**Architecture:** Refine only the `savedPath` branch in `NewRequestForm.tsx`. Reuse the existing shadcn `Card`, success tone tokens, Lucide icon, and Link/Button composition; preserve the existing saved destination behavior and no-server-state changes.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS, shadcn/ui, Vitest.

**Spec:** In-session design approved by the user: preserve the saved-request destination and factual copy while improving hierarchy, spacing, containment, responsive sizing, and touch targets.

## Global Constraints

- Keep the existing `savedPath` route unchanged.
- Preserve `role="status"` for assistive technology.
- Use the project’s success tone tokens and existing Card/Button patterns.
- Make the mobile action full-width and at least 44px tall; desktop may use a compact 32px control.
- Do not alter form, payment, draft, or navigation behavior outside the saved-state branch.

## Review Focus

- Mobile overflow: the card and action must fit narrow screens without clipping.
- Desktop proportion: the state must read as compact app UI, not an oversized landing block.
- Accessibility: status messaging, icon, heading semantics, and button focus must remain usable.
- Dark mode: success tint and text must use the existing tone tokens.
- Route preservation: the action must still point to the exact `savedPath`.

---

### Task 1: Add the saved-state render assertion

**Files:**
- Modify: `src/app/(student)/dashboard/requests/new/new-request-form.test.tsx`
- Test: `src/app/(student)/dashboard/requests/new/new-request-form.test.tsx`

**Interfaces:**
- Consumes: existing `NewRequestForm` props and `savedPath` review state.
- Produces: a static markup test covering the saved-state heading, status role, and destination link.

- [ ] **Step 1: Write the failing test**

Add a test that renders `NewRequestForm` with a review state whose `savedPath` is set. Because the component obtains state internally, expose only existing behavior through the public review APIs; if static markup cannot reach the saved branch, add a small exported presentational component for the saved state and test that instead.

Assert:
- `Your request was saved.` is present.
- `Open saved request` is present.
- the destination is `/dashboard/requests/req`.
- the status role is present.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/app/(student)/dashboard/requests/new/new-request-form.test.tsx`
Expected: the new saved-state assertion fails or the test target is not yet exported.

### Task 2: Implement the saved-state card

**Files:**
- Modify: `src/app/(student)/dashboard/requests/new/NewRequestForm.tsx`
- Test: `src/app/(student)/dashboard/requests/new/new-request-form.test.tsx`

**Interfaces:**
- Consumes: `savedPath: string` from review state.
- Produces: a centered `Card` with one success icon, a heading, supporting copy, and the existing destination link.

- [ ] **Step 1: Add a small presentational saved-state branch**

If needed, export `SavedRequestState({ savedPath }: { savedPath: string })` for testability. It must render:
- a `Card` with `mx-auto max-w-2xl`
- a centered `CardContent` with `py-10 sm:py-8`
- a success icon container using `bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]`
- heading `Your request was saved.`
- factual supporting copy: `You can reopen it and continue when you’re ready.`
- a `Button asChild` whose `Link` target is `savedPath`; copy remains `Open saved request`
- responsive button sizing: `w-full min-h-11 sm:w-auto sm:min-h-9`
- status semantics: `role="status"` on the heading or message wrapper

- [ ] **Step 2: Replace the existing `savedPath` branch**

Change the branch at `if (savedPath)` to render `SavedRequestState` instead of the current bare text and button.

- [ ] **Step 3: Run the focused test**

Run: `npm test -- src/app/(student)/dashboard/requests/new/new-request-form.test.tsx`
Expected: PASS.

- [ ] **Step 4: Run lint for the modified files**

Run: `npx eslint 'src/app/(student)/dashboard/requests/new/NewRequestForm.tsx' 'src/app/(student)/dashboard/requests/new/new-request-form.test.tsx'`
Expected: no lint errors.
