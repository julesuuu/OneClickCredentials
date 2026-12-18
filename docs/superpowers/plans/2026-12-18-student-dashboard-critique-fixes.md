# Student Dashboard Critique Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resolve all four current dashboard critique findings while preserving the profile-first student experience.

**Architecture:** Use existing design tokens and Better Auth UI class overrides for the sidebar email contrast. Make profile detail columns container-responsive, move editing to a profile-wide action, and mark only schema-confirmed optional fields as optional.

**Tech Stack:** Next.js App Router, TypeScript, Tailwind CSS, Better Auth UI, Vitest.

**Spec:** `.impeccable/critique/2026-12-18T14-01-15Z__src-app-student-dashboard-page-tsx.md`

## Global Constraints

- Meet the product's WCAG 2.2 AA contrast requirement; normal text must reach 4.5:1.
- Reuse the existing `primary-foreground` token; do not add a new brand color.
- Keep profile details one column on narrow cards and two columns only when the card is wide enough.
- Only identify `nickname` and `lrn` as optional; preserve factual field requirements from the onboarding schema.
- Keep New Request, Track requests, and profile-edit destinations unchanged.
- Keep touch controls at least 44px on phone widths.

## Review Focus

- Narrow card: profile rows remain a single column and do not overflow.
- Wide card: each section uses two columns; long values wrap, and the address still spans the full row.
- Missing values: nickname and LRN are explicitly optional; other missing fields are not mislabeled optional.
- Edit action: visible label and placement communicate that it edits the whole profile.
- Light and dark themes: sidebar email meets 4.5:1 contrast against the rendered UserButton background.

---

### Task 1: Make profile details responsive and clarify optional fields

**Files:**
- Modify: `src/components/dashboard/profile-section.tsx`
- Modify: `src/app/(student)/dashboard/page.tsx`
- Test: `src/components/dashboard/profile-section.test.tsx`

**Interfaces:**
- Consumes: profile rows, existing card layout, current onboarding schema.
- Produces: a definition list that is one column by default, two columns at a wide card container, and supports an explicit optional marker.

- [x] **Step 1: Update the ProfileSection test** to assert base single-column layout, wide-container two-column layout, optional labeling, and retained row rendering.
- [x] **Step 2: Run the focused test** and confirm it fails for the missing responsive/optional behavior.
- [x] **Step 3: Implement the responsive grid and optional marker** in `ProfileSection`; retain `fullWidth` behavior for Address.
- [x] **Step 4: Update dashboard rows** to mark Nickname and Learner Reference Number optional.
- [x] **Step 5: Run the focused test** and confirm it passes.

### Task 2: Align edit scope and correct sidebar contrast

**Files:**
- Modify: `src/app/(student)/dashboard/page.tsx`
- Modify: `src/components/workspace-sidebar.tsx`

**Interfaces:**
- Consumes: existing profile route, `Button`, `Pencil`, `UserButton`, and `primary-foreground`.
- Produces: a visible profile-wide edit action and an opaque, contrast-safe UserButton email subtitle.

- [x] **Step 1: Move the edit action** out of the Personal Information heading to the top of the complete profile-details card. Give it a visible “Edit profile” label and retain a 44px phone target.
- [x] **Step 2: Pass `classNames.trigger.user.subtitle`** to `UserButton` with `text-primary-foreground opacity-100`.
- [x] **Step 3: Run lint and the complete Vitest suite.**
- [x] **Step 4: Inspect the signed-in page at 390×844 and desktop width; run axe WCAG 2 A/AA and verify the contrast finding is gone in light and dark themes.**
- [x] **Step 5: Run `impeccable detect --json --changed` and `git diff --check`; resolve any in-scope findings.**
