# Sidebar Legal Disclosure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reduce visible sidebar choices by putting four existing policy links under an accessible expandable Legal row.

**Architecture:** Extend the shared sidebar navigation model with a disclosure entry containing existing leaf links. Render it with the installed Radix Collapsible primitive and existing sidebar submenu styles. Student Account and admin Setup each receive one Legal disclosure; policy routes and labels remain unchanged.

**Tech Stack:** Next.js, React, TypeScript, `radix-ui`, shadcn sidebar primitives, Vitest, React server rendering.

**Spec:** `docs/superpowers/specs/2026-12-19-sidebar-legal-disclosure-design.md`

## Global Constraints

- No new route, dependency, or policy-copy change.
- Keep all four existing policy links directly accessible after one disclosure action.
- Disclosure starts collapsed except when the current route is one of its policy routes.
- Preserve student Account and admin Setup groups, their non-legal destinations, icons, active states, and mobile drawer behavior.
- Do not change Transactions badges or status queries in this pass.

## Review Focus

- Ordinary dashboard routes start with Legal collapsed — assert `aria-expanded="false"` in the SSR component test.
- A current policy route starts with Legal expanded and the matching link active — test each of the four routes.
- Pointer and keyboard activation update disclosure state — verify click, Enter, and Space in the browser.
- Expanded disclosure exposes exactly the four existing route/href pairs — assert all hrefs in the component test.
- In the collapsed desktop rail, Legal remains identifiable by its tooltip and its child links stay hidden until expanded — verify at 1280px; verify the same trigger and links in the phone drawer.

---

### Task 1: Add an accessible Legal disclosure to shared workspace navigation

**Files:**
- Modify: `src/components/workspace-sidebar.tsx`
- Modify: `src/components/app-sidebar.tsx`
- Modify: `src/components/admin-sidebar.tsx`
- Create: `src/components/workspace-sidebar.test.tsx`

**Interfaces:**
- `WorkspaceNavItem` remains the leaf-link model with its existing `title`, `url`, `icon`, and optional active/badge fields.
- Add a `WorkspaceNavDisclosure` model with `title`, `icon`, and `items: WorkspaceNavItem[]`; allow `WorkspaceNavGroup.items` to contain either entry.
- Render disclosure children with the existing `SidebarMenuSub`, `SidebarMenuSubItem`, and `SidebarMenuSubButton` primitives.

- [ ] **Step 1: Write failing SSR tests** in `src/components/workspace-sidebar.test.tsx`. Mock `usePathname`, render `WorkspaceSidebar` inside `SidebarProvider`, and assert: normal route has a Legal disclosure trigger with `aria-expanded="false"`; each of the four policy routes renders the trigger expanded and marks its matching child link active; all four original policy hrefs remain present.
- [ ] **Step 2: Run the focused test and confirm failure.** Run `npx vitest run src/components/workspace-sidebar.test.tsx`; expected: FAIL because disclosure navigation is not implemented.
- [ ] **Step 3: Implement the union navigation entry** in `workspace-sidebar.tsx`. Use Radix Collapsible with `defaultOpen` derived from whether `pathname` matches one of the disclosure child URLs; use a labelled trigger, `aria-expanded`, existing submenu primitives, existing icons/labels/URLs, and `setOpenMobile(false)` on child navigation. Keep leaf rendering unchanged.
- [ ] **Step 4: Replace the four policy leaf siblings with one `Legal` disclosure** in each role sidebar. Keep the same policy child order, icons, labels, and URLs in student Account and admin Setup.
- [ ] **Step 5: Run the focused test and confirm pass.** Run `npx vitest run src/components/workspace-sidebar.test.tsx`; expected: PASS for collapsed default, active-route expansion, active child, and preserved hrefs.
- [ ] **Step 6: Verify interaction and responsive states in the browser.** At 1280px, test click/Enter/Space, hover/focus tooltip in collapsed rail, and hidden/revealed children. At 390×844, verify the disclosure opens, links navigate and close the drawer, and an active policy route opens Legal.
- [ ] **Step 7: Run `npx eslint src/components/workspace-sidebar.tsx src/components/app-sidebar.tsx src/components/admin-sidebar.tsx src/components/workspace-sidebar.test.tsx`, `npm test`, `npx tsc --noEmit`, and `git diff --check`; expected: all pass.**
