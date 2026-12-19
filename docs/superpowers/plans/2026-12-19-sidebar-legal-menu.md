# Sidebar Legal Submenu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore legal-page navigation as an inline collapsible submenu and put the account/profile menu at the bottom of both workspace sidebars.

**Architecture:** Use a `SidebarMenuButton` disclosure and indented `SidebarMenuSub` links. Pass `/dashboard` or `/admin` as the route prefix; expand automatically on legal routes and expand the main sidebar if the disclosure is selected in icon-only mode. Place the native Better Auth `UserButton` in `SidebarFooter` and keep the header trigger.

**Tech Stack:** Next.js, React, TypeScript, shadcn/ui, Vitest, agent-browser.

**Spec:** `docs/superpowers/specs/2026-12-19-sidebar-legal-menu-design.md`

## Global Constraints

- Add one collapsible Legal parent row after the existing workspace navigation.
- Show the four indented legal-page links when Legal is expanded.
- Start collapsed, but expand automatically while viewing a legal page.
- Use workspace-specific `/dashboard/...` and `/admin/...` routes.
- Preserve existing legal page content and routes.
- Place the account/profile control at the very bottom of each sidebar.
- Keep the existing header account menus.

## Review Focus

- Default route: submenu starts collapsed; assert `aria-expanded="false"`.
- Legal route: submenu opens automatically with all four links and the correct prefix; test student and admin variants.
- Icon-only sidebar: selecting Legal expands both the sidebar and submenu; verify in-browser.
- Mobile drawer: selecting a legal link navigates and closes the drawer; verify in-browser.
- Keyboard: disclosure and nested links remain keyboard-operable; verify in-browser.

---

### Task 1: Shared inline Legal submenu

**Files:**
- Modify: `src/components/workspace-sidebar.tsx`
- Modify: `src/components/app-sidebar.tsx`
- Modify: `src/components/admin-sidebar.tsx`
- Modify: `src/components/dashboard-header.tsx`
- Modify: `src/components/admin-header.tsx`
- Test: `src/components/workspace-sidebar.test.tsx`

**Interfaces:**
- `WorkspaceSidebarProps` receives `legalHrefPrefix: "/dashboard" | "/admin"`.
- The student sidebar passes `/dashboard`; the admin sidebar passes `/admin`.
- Legal destinations are `privacy-policy`, `terms-of-service`, `data-protection`, and `cookies`.
- The existing Better Auth `UserButton` is used as the footer account/profile menu.

- [x] **Step 1: Write regression tests** for collapsed-by-default disclosure, four nested links and workspace-specific hrefs on legal routes, preserved main navigation groups, and the footer account control.
- [x] **Step 2: Run `npm test -- src/components/workspace-sidebar.test.tsx`** and confirm the new disclosure/link assertions fail.
- [x] **Step 3: Finish the inline disclosure** in `WorkspaceSidebar` using `SidebarMenuSub`, `SidebarMenuSubItem`, and `SidebarMenuSubButton`. Initialize expanded state from the current legal route; when selected in icon-only mode, expand the main sidebar and submenu. Close the mobile drawer when a legal link is selected.
- [x] **Step 4: Keep route prefixes explicit** in `AppSidebar` and `AdminSidebar`.
- [x] **Step 5: Restore the native profile in the sidebar footer** and keep both workspace header triggers.
- [x] **Step 6: Run the sidebar test file** and confirm student/admin routes and footer account controls pass.
- [x] **Step 7: Verify spacing, expanded, icon-only, mobile, and keyboard behavior** in the browser.
- [x] **Step 8: Run `npm test`, `npm run lint`, `npx tsc --noEmit`, and `git diff --check`.**
- [x] **Step 9: Run `graphify update .`** to refresh the code graph.
