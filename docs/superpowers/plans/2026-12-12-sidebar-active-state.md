# Sidebar Active State Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the admin sidebar the same orange active-item highlight the student sidebar already has, by making it the shared default in `WorkspaceSidebar`.

**Architecture:** `menuItemClassName` in `WorkspaceSidebar` gains the student's current active-class string as its default parameter value; `AppSidebar` drops its override; `AdminSidebar` is untouched and inherits the new default. Student rendering is unchanged.

**Tech Stack:** Next.js 16, TypeScript, Tailwind (shadcn sidebar), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-12-sidebar-active-state-design.md`

## Global Constraints

- Exact class string (verbatim from current `AppSidebar`): `data-[active=true]:bg-primary/10 data-[active=true]:text-primary-text data-[active=true]:font-medium`
- No token/colour, hover, layout, or navigation changes. No new dependencies.
- `npm run lint` before committing; run `graphify update .` after the change (output is gitignored).

## Review Focus

1. Student sidebar active item must be visually unchanged in light and dark mode (same classes reach the button, same merge order).
2. Admin sidebar active item must show the orange highlight, including over hover (verify `data-active` styling still wins as it does for students today).
3. The disabled student "New Request" item keeps its current appearance/behaviour.
4. No other `WorkspaceSidebar` consumer regresses (only `AppSidebar` and `AdminSidebar` exist; superadmin has no sidebar).

---

### Task 1: Shared orange active default in WorkspaceSidebar

**Files:**
- Modify: `src/components/workspace-sidebar.tsx:50-57,82,92`
- Modify: `src/components/app-sidebar.tsx:79` (remove prop)
- Docs (already written): spec + this plan

**Interfaces:**
- Consumes: nothing.
- Produces: `WorkspaceSidebarProps.menuItemClassName` defaulting to the exact class string in Global Constraints; both existing call sites then render identical active classes.

- [ ] **Step 1: Set the default in `WorkspaceSidebar`**

In the destructuring, give `menuItemClassName` the default value (exact string above), and replace both `` className={`min-h-11 sm:h-8 ${menuItemClassName ?? ""}`} `` usages with `` className={`min-h-11 sm:h-8 ${menuItemClassName}`} ``.

- [ ] **Step 2: Remove the override from `AppSidebar`**

Delete the `menuItemClassName="..."` prop (currently line 79). Leave `activeMatch`, `brandHref`, `redirectToSignIn`, and `menuItemClassName`'s other call-site behaviour untouched. `AdminSidebar` needs no edit.

- [ ] **Step 3: Verify**

Run: `npm run lint`, `npm test`, `npm run build` separately.
Expected: all pass. Then confirm with `grep -n "bg-primary/10" src/components/workspace-sidebar.tsx src/components/app-sidebar.tsx src/components/admin-sidebar.tsx` — string present only in `workspace-sidebar.tsx`.

- [ ] **Step 4: Visual check**

With `npm run dev` and a signed-in admin + student session (local dev accounts), open `/admin/requests` and `/dashboard/transactions`: active item orange in both, hover on inactive items unchanged, dark mode active item readable. If no local session is available, record that and rely on Step 3 evidence (student classes are byte-identical by construction).

- [ ] **Step 5: Graph update and commit**

```bash
graphify update .
git add src/components/workspace-sidebar.tsx src/components/app-sidebar.tsx docs/superpowers/specs/2026-12-12-sidebar-active-state-design.md docs/superpowers/plans/2026-12-12-sidebar-active-state.md
git commit -m "fix: unify sidebar active state across student and admin"
```
