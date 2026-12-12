# Student Request Sidebar Availability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep “New Request” visible in the student sidebar but unavailable until profile onboarding is complete.

**Architecture:** Add an optional disabled state to shared workspace navigation items. Render disabled items as native disabled sidebar buttons rather than links, and set that state for “New Request” while `canRequest` is false. Leave the existing request-route server guard unchanged.

**Tech Stack:** Next.js App Router, React, TypeScript, shared shadcn sidebar components, Vitest, ESLint.

**Spec:** `docs/superpowers/specs/2026-12-12-student-request-sidebar-design.md`

## Global Constraints

- Do not change onboarding requirements or request authorization.
- Disabled navigation must not render an actionable link or respond to pointer/keyboard activation.
- Completed-profile navigation and other workspaces must remain unchanged.
- Do not add test dependencies; this repository has no existing sidebar component test setup.

## Review Focus

- Incomplete profile: New Request remains visible but is disabled, has no request URL link, and exposes the onboarding requirement accessibly (verify in browser and inspect its accessible description).
- Completed profile: New Request remains an active link to `/dashboard/requests/new` (verify in browser).
- Disabled navigation in expanded and collapsed sidebar: item stays understandable and does not activate (verify in browser; inspect native disabled semantics).
- Mobile sidebar: disabled item does not close the sidebar or navigate (verify in browser).
- Direct URL access by an incomplete profile: existing server guard still blocks access (verify remains unchanged; do not modify its implementation).

---

### Task 1: Render New Request as visible but disabled before onboarding

**Files:**
- Modify: `src/components/workspace-sidebar.tsx`
- Modify: `src/components/app-sidebar.tsx`

**Interfaces:**
- Consumes: `AppSidebar({ canRequest }: { canRequest: boolean })` and existing `WorkspaceNavItem`.
- Produces: `WorkspaceNavItem.disabled?: boolean` and `WorkspaceNavItem.disabledDescription?: string`, used by `WorkspaceSidebar` to render a native disabled `SidebarMenuButton` with an accessible description instead of a `Link` when disabled.

- [ ] **Step 1: Add disabled-state behavior to `WorkspaceSidebar`**

Add optional `disabled?: boolean` to `WorkspaceNavItem`. In `renderNavigationGroup`, branch per item: render the current link and active-state behavior when enabled; otherwise render a `SidebarMenuButton` without `asChild`, pass its native `disabled` prop, and render the same icon and title. Add an accessible description explaining that the student must complete their profile before requesting documents; do not rely on a tooltip trigger for the native disabled button. Keep mobile-close behavior attached only to active links.

- [ ] **Step 2: Show New Request regardless of profile completion**

In `src/components/app-sidebar.tsx`, remove `hidden: !canRequest` and set `disabled: !canRequest` on the New Request item. Keep its title, URL, icon, and all other student navigation unchanged.

- [ ] **Step 3: Run static checks and existing tests**

Run: `npm run lint`
Expected: PASS with no lint errors.

Run: `npm test`
Expected: PASS; existing suite remains green.

- [ ] **Step 4: Manually verify the sidebar and route guard**

With an incomplete student profile, verify New Request is visible, visually disabled, exposes the profile-completion description accessibly, cannot be activated, and does not navigate or close the mobile sidebar. Verify direct navigation to `/dashboard/requests/new` remains blocked by the existing server guard. With a completed profile, verify New Request remains an active link to `/dashboard/requests/new` and other sidebar items remain unchanged.
