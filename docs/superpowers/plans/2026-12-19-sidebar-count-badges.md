# Sidebar Count Badges Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make sidebar counts read as subtle badges in both admin and student navigation.

**Architecture:** Add existing sidebar theme tokens to the shared `SidebarMenuBadge` usage in `WorkspaceSidebar`. Keep count content, positioning, visibility, and accessibility behavior unchanged.

**Tech Stack:** React, TypeScript, Tailwind CSS, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-19-sidebar-count-badges-design.md`

## Global Constraints

- Use existing sidebar theme tokens so the treatment works in light and dark themes.
- Preserve current badge placement, shape, count content, accessibility labels, and visibility rules.
- Apply the same treatment to admin and student sidebar counts.

## Review Focus

- Positive student counts retain their current text and accessible meaning.
- Admin request and appointment counts receive the same styling.
- Zero-count omission and existing count caps remain unchanged.
- Active and inactive links keep legible badge contrast.
- The style is theme-token based, with no new hard-coded colors.

---

### Task 1: Style shared sidebar count badges

**Files:**
- Modify: `src/components/workspace-sidebar.tsx`
- Test: `src/components/workspace-sidebar.test.tsx`

**Interfaces:**
- Consumes: existing `SidebarMenuBadge` and student/admin navigation badge props.
- Produces: shared count badges styled with `bg-sidebar-accent text-sidebar-accent-foreground`.

- [x] **Step 1: Add a regression test** asserting that a positive student badge and positive admin badge both render with `bg-sidebar-accent text-sidebar-accent-foreground`.
- [x] **Step 2: Run `npm test -- src/components/workspace-sidebar.test.tsx`** and confirm the new assertions fail before the style change.
- [x] **Step 3: Add the two theme-token classes** to the shared `SidebarMenuBadge` use in `src/components/workspace-sidebar.tsx`; do not change badge logic or accessible labels.
- [x] **Step 4: Run `npm test -- src/components/workspace-sidebar.test.tsx`** and confirm it passes.
- [x] **Step 5: Verify the rendered admin badge in light and dark themes**; assert both student/admin badge classes in the component test; run `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.
