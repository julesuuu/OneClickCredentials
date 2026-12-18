# Citizenship Select Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace free-text citizenship entry in student onboarding with a searchable country selector and a conditional custom value for “Other.”

**Architecture:** Keep the existing persisted `citizenship` string. Add a small country-option data module and a keyboard-accessible searchable picker in the onboarding form; selecting “Other” reveals a required text input, and submission normalizes to the existing uppercase string convention.

**Tech Stack:** Next.js, React, TypeScript, TanStack Form, Zod, Vitest, existing shadcn/Radix UI patterns.

**Spec:** `docs/superpowers/specs/2026-12-18-citizenship-select-design.md`

## Global Constraints

- Do not preselect a citizenship.
- Include “Filipino” and “Other.”
- Keep citizenship stored as a string; no database migration.
- Keep the picker keyboard accessible and usable on mobile.
- Normalize submitted values using the existing uppercase validation pattern.

## Review Focus

- Empty citizenship: cannot continue without selecting an option or entering an Other value.
- Other selected with blank custom value: show required validation and block submission.
- Switching from Other to a listed option: discard the stale custom value and submit the selected option.
- Search with no matching option: provide a clear no-results state and retain “Other.”
- Existing profiles with an unlisted citizenship: show the saved value and allow the user to change it.

---

### Task 1: Searchable citizenship picker and onboarding validation

**Files:**
- Create: `src/lib/citizenship-options.ts` — canonical selectable values, including Filipino and Other.
- Modify: `src/app/(student)/dashboard/onboarding/_components/OnboardingStep1.tsx` — searchable picker and conditional Other input.
- Modify: `src/app/(student)/dashboard/onboarding/types.ts` — selected/custom citizenship validation and final string normalization.
- Test: onboarding component and schema tests alongside existing onboarding tests.

**Interfaces:**
- `citizenshipOptions`: readonly list of `{ value: string; label: string }`, excluding the special `OTHER` sentinel.
- Persisted form value remains `citizenship: string`; `OTHER` is never persisted.

- [ ] **Step 1: Add schema tests** for missing selection, a standard selection, Other without a custom value, Other with a custom value, and uppercase normalization.
- [ ] **Step 2: Run the focused schema tests** and verify the new cases fail.
- [ ] **Step 3: Add the citizenship options and schema behavior** while preserving the final `citizenship: string` form shape and existing profile compatibility.
- [ ] **Step 4: Add UI tests** for searching/selecting an option, showing and validating the Other input, changing away from Other, and displaying a saved unlisted value.
- [ ] **Step 5: Implement the accessible searchable picker** using existing project primitives; ensure keyboard navigation, a no-results state, mobile-friendly sizing, and an Other choice.
- [ ] **Step 6: Run focused onboarding tests, then `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build`.**
