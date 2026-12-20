# Admin Theme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make admin work queues easier to scan in refined neutral light mode and Primer Dark Default.

**Architecture:** Mark the existing admin sidebar provider and import one scoped stylesheet
from its layout. Use existing semantic variables and component slots, including portal
content rendered below `body`. Keep shared component defaults intact.

**Tech Stack:** Next.js App Router, Tailwind CSS, shadcn/ui, Vitest, browser checks.

**Spec:** [Approved admin theme design](../specs/2026-12-20-admin-theme-design.md)

## Global Constraints

- Branch `feature/admin-theme`. Only `/admin` and its descendants change.
- Preserve elements, labels, layouts, breakpoints, destinations, interactions, fonts and theme switch.
- Use the spec's color and sizing tables. No new UI dependency.
- Require 4.5:1 normal text contrast and 3:1 for necessary control boundaries and focus indicators.
- Run `npm run lint` before each commit. Stage only the files for that task.

## Review Focus

1. A portaled lookup dialog or mobile menu inherits the current theme and returns focus on close.
2. Leaving admin restores the original theme even during client-side navigation.
3. Long names and high counts remain legible at 390px without widening the page.
4. Empty queues retain their existing messages and layout.
5. Cancelled and rejected requests stay distinguishable in either mode.

---

### Task 1: Scope the palette and overlays

**Files:** Modify `src/app/(admin)/admin/layout.tsx`; create `src/app/(admin)/admin/admin-theme.css`.

**Interface:** `data-admin-theme` on `SidebarProvider` marks the active workspace.
Use `body:has([data-admin-theme])` for inherited variables and prefix dark overrides
with `.dark`. Scope component rules to the marker or admin-active portal slots.

- [ ] Run `npm run dev`. Record light and dark baseline styles for admin, student and
  superadmin. In dark mode confirm the current card differs from `rgb(21, 27, 35)`.
- [ ] Import the stylesheet and apply the marker. Map the spec's color roles to existing
  background, card, sidebar, popover, foreground, border, input, primary and ring variables.
  Use separate neutral control hover and pressed colors. Keep input boundaries visible.
- [ ] Check computed styles in both modes. In dark mode expect card `#151b23`, page
  `#0d1117`, overlay `#010409` and text `#f0f6fc`. Open lookup, dropdown, select,
  popover and mobile sheet; dismiss with Escape and verify focus returns to each trigger.
- [ ] Navigate away and verify the marker is absent and non-admin computed colors match baseline.
- [ ] Commit `feat(admin): scope neutral and Primer dark colors to admin`.

### Task 2: Size the shell and shared controls

**Files:** Modify `src/app/(admin)/admin/admin-theme.css`, `src/app/(admin)/admin/layout.tsx`,
`src/components/admin-header.tsx` and `src/components/admin-sidebar.tsx`.

**Interface:** Consume Task 1's marker. Target existing sidebar, button, input, card
and table slots. Set desktop `--sidebar-width` on the provider without changing collapsed width.

- [ ] At 1440px record the expanded sidebar, header, input and row sizes against the spec.
- [ ] Set 240px expanded width, 56px header, 36px navigation rows and 16px icons.
  Use a neutral active fill, semibold label, orange marker and neutral counts.
- [ ] Apply the spec's type scale, 36px desktop controls, 6px control radius, 16px
  card padding and gaps, 8px card radius, 1px borders and no card shadows.
  Give table rows at least 44px and cells 12px horizontal padding.
- [ ] Check expanded and collapsed navigation at 1440px and the drawer at 390px.
  Confirm 44px mobile targets, 16px input text, keyboard focus visibility and no
  clipped labels with four-digit counts. Check that long rows grow at 768px.
- [ ] Commit `style(admin): align navigation, cards and control sizing`.

### Task 3: Apply dashboard hierarchy and verify workflows

**Files:** Under `src/app/(admin)/admin/`, modify `page.tsx`, `NeedsAttention.tsx`,
`lookup/AdminLookup.tsx` and `admin-theme.css`.

**Interface:** Consume the scoped styles and existing `--status-*` and `--tone-*`
variables. Preserve `statusBarFills`, request data, filters and all link targets.

- [ ] Capture a populated and empty dashboard baseline. Confirm dark rejected and
  cancelled bars currently share a fill.
- [ ] Apply tabular numbers to counts, amounts and times. Emphasize lookup results
  and attention counts over descriptions. Keep the dashboard heading visually hidden.
- [ ] Use amber pending, blue processing, distinct green ready/completed shades,
  red rejected and muted gray cancelled. Check actual text/fill and focus contrast.
- [ ] In both modes at 390, 768 and 1440px check dashboard, requests, payments,
  appointments, accounts, documents and availability. Exercise lookup, filters and
  theme switching. Verify empty messages, long names, status labels, table scrolling
  and `document.documentElement.scrollWidth <= window.innerWidth`.
- [ ] Run `npm test` and `npm run lint`; expect zero failures. Run `graphify update .`
  and review `git status --short` for unintended changes.
- [ ] Commit `style(admin): clarify dashboard values and request statuses`.
