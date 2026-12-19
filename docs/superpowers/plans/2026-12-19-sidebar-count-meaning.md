# Sidebar Count Meaning Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make admin queue counts understandable without adding visible text to numeric-only pills.

**Architecture:** Keep admin badge visuals numeric-only. Use each item's `badgeAriaLabel` for the assistive name and collapsed tooltip, with a count/label fallback for items that lack one.

**Tech Stack:** Next.js, React, TypeScript, Tailwind CSS, Vitest, agent-browser.

**Spec:** `docs/superpowers/specs/2026-12-19-sidebar-count-meaning-design.md`

## Global Constraints

- Preserve existing count calculations, zero-count omission, caps, routes, and navigation.
- Admin Requests has an accessible/collapsed-tooltip meaning of “N pending requests”; appointments say “N appointments today”.
- Visible admin pills remain numeric-only.
- Collapsed tooltips include the count and its meaning.
- Keep the student Transactions badge’s “ready” wording and accessible description.

## Review Focus

- Positive Requests counts remain visually numeric and expose pending meaning accessibly.
- Positive appointment counts remain visually numeric and expose today meaning accessibly.
- Collapsed tooltips include count and meaning; zero-count items retain title-only tooltips.
- Student ready counts retain current text, accessible meaning, and capped display.
- Long counts, including 100+, use the existing visible cap while tooltips remain useful and truthful.

---

### Task 1: Add count meaning to badges and collapsed tooltips

**Files:**
- Modify: `src/components/workspace-sidebar.tsx`
- Modify: `src/components/admin-sidebar.tsx`
- Test: `src/components/workspace-sidebar.test.tsx`

**Interfaces:**
- Consumes: `WorkspaceNavItem.badge`, `badgeLabel`, `badgeAriaLabel`, and the `SidebarMenuButton` string tooltip API.
- Produces: numeric-only admin badges and collapsed tooltips such as `6 pending requests`.

- [ ] **Step 1: Update the regression assertions** to require number-only admin pills, accessible names `6 pending requests` and `2 appointments today`, and unchanged student ready wording.
- [ ] **Step 2: Run `npm test -- src/components/workspace-sidebar.test.tsx`** and confirm the updated tooltip assertion fails before the implementation change.
- [ ] **Step 3: Keep admin badge content numeric-only** in `src/components/admin-sidebar.tsx`; provide accessible labels for pending requests and appointments today.
- [ ] **Step 4: Use `badgeAriaLabel` for the collapsed tooltip text** in `src/components/workspace-sidebar.tsx`, with existing count/label fallback and title-only tooltips when no positive badge exists.
- [ ] **Step 5: Run the sidebar test file** and confirm all assertions pass.
- [ ] **Step 6: Verify Requests collapsed tooltip reads `6 pending requests`** in the browser; verify student Transactions still says “ready”.
- [ ] **Step 7: Run `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`**; resolve failures introduced by this change.
