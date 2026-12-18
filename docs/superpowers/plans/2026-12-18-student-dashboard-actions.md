# Student Dashboard Actions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the dashboard request summary with two clear actions and put profile editing next to Personal Information.

**Architecture:** Keep the profile identity card and its optional student number. Remove dashboard-only request fetching and summary UI, add a secondary Transactions link, and place an accessible pencil link in the Personal Information heading.

**Tech Stack:** Next.js App Router, TypeScript, Tailwind CSS, lucide-react, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-18-student-dashboard-actions-design.md`

## Global Constraints

- **New Request** is primary; **Track requests** links to `/dashboard/transactions`.
- **Edit profile** links to `/dashboard/profile` from beside Personal Information.
- Hide an absent or `N/A` student number; do not render a placeholder.
- Keep mobile touch targets at least 44px and retain visible focus.
- Do not change Transactions behavior.

## Review Focus

- Missing student number: no empty badge or reserved blank space.
- Narrow phone width: identity and both actions wrap without overflow.
- Keyboard navigation: both links have visible focus and the pencil has a text alternative.
- Transactions entry: Track requests reaches `/dashboard/transactions`.
- Edit entry: pencil reaches `/dashboard/profile`.

---

### Task 1: Refine the student dashboard actions

**Files:**
- Modify: `src/app/(student)/dashboard/page.tsx`
- Modify: `src/components/dashboard/profile-section.tsx`
- Create: `src/components/dashboard/profile-section.test.tsx`
- Remove: `src/components/dashboard/request-summary.tsx`
- Remove: `src/components/dashboard/request-summary.module.css`

**Interfaces:**
- Consumes: existing profile data, `ProfileSection`, shared `Button`, `Link`, and `Pencil` from lucide-react.
- Produces: `ProfileSectionProps.action?: React.ReactNode`, rendered beside the existing heading; dashboard profile card with New Request and Track requests; Personal Information with an Edit profile pencil link.

- [ ] **Step 1: Add a ProfileSection test** proving the optional action renders alongside the section heading while the existing title and rows remain present.
- [ ] **Step 2: Run the focused test** and verify it fails because `ProfileSection` does not yet accept/render an action.
- [ ] **Step 3: Add `action?: React.ReactNode` to `ProfileSectionProps`** and render it opposite the icon/title in the heading row without changing other section call sites.
- [ ] **Step 4: Update `DashboardPage`** to remove request fetching, the request summary, and its heading; add the outlined “Track requests” link to `/dashboard/transactions`; pass a `Pencil` link with accessible name “Edit profile” and 44px minimum target to the Personal Information `ProfileSection`; retain conditional student-number rendering.
- [ ] **Step 5: Remove the obsolete request-summary component and CSS module.**
- [ ] **Step 6: Run the focused test and check** `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
- [ ] **Step 7: Capture phone and desktop dashboard views** and inspect the authenticated state for wrapping, spacing, and visible focus; if authentication prevents access, report that limit.
