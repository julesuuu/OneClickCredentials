# Sidebar Mobile Clarity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prevent the mobile drawer Close control from crowding the brand and keep navigation labels readable at narrow widths with enlarged text.

**Architecture:** Preserve the current shared sidebar and Sheet drawer. Make targeted responsive class changes to the mobile header and navigation labels without changing route, badge, or desktop behavior.

**Tech Stack:** Next.js, React, TypeScript, Tailwind CSS, Vitest, agent-browser.

**Spec:** `docs/superpowers/specs/2026-12-19-sidebar-mobile-clarity-design.md`

## Global Constraints

- Keep the existing drawer and navigation pattern.
- Preserve desktop behavior, routes, badges, and status behavior.
- Do not modify admin/student permissions or database data.

## Review Focus

- At 320px, the brand and Close control must not overlap.
- At enlarged text, labels must wrap and menu rows must grow instead of clipping.
- Normal mobile and desktop navigation must remain unchanged.
- Keep the existing Close accessible name and keyboard behavior.
- Ensure no horizontal overflow is introduced in the drawer.

---

### Task 1: Improve narrow mobile sidebar layout

**Files:**
- Modify: `src/components/workspace-sidebar.tsx`
- Modify: `src/components/ui/sidebar.tsx` only if required for menu text wrapping
- Test: `src/components/workspace-sidebar.test.tsx`

**Interfaces:**
- Consumes: existing `WorkspaceSidebar`, `SidebarHeader`, and `SidebarMenuButton` APIs.
- Produces: mobile-only layout styling that reserves header space for Close and permits labels to wrap at enlarged text sizes.

- [x] **Step 1: Add a focused regression assertion** for mobile label wrapping or header spacing using the existing component test conventions.
- [x] **Step 2: Run `npm test -- src/components/workspace-sidebar.test.tsx`** and confirm the new assertion fails before the implementation.
- [x] **Step 3: Make the smallest mobile-only class adjustment** so the header brand clears the Close control and text labels can wrap with auto-growing rows; retain desktop truncation/collapsed behavior.
- [x] **Step 4: Run `npm test -- src/components/workspace-sidebar.test.tsx`** and confirm it passes.
- [x] **Step 5: Verify rendered behavior** at 320×568, 390×844, and 1280×800; repeat the 320px check with enlarged text and confirm no overlap, clipping, or horizontal overflow.
- [x] **Step 6: Run `npm run lint`, `npx tsc --noEmit`, and `git diff --check`**; resolve any failures introduced by this change.
