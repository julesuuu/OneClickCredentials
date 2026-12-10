# Admin Document Types Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Polish the admin document-types screen for faster scanning, clearer actions, and better narrow-screen usability without changing its CRUD workflow.

**Architecture:** Keep the existing `DocumentTypesManager` client component, table, dialogs, query mutations, and server actions. Make a focused presentation/accessibility pass in the manager and preserve the shared admin shell and design system.

**Tech Stack:** Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, Vitest, ESLint.

**Spec:** `docs/superpowers/specs/2026-12-11-admin-document-types-design.md`

## Global Constraints

- Follow the compact admin layout and 4px spacing rhythm; do not copy landing-page spacing into admin screens.
- Keep app surfaces flat by default; use hairline dividers and tonal steps rather than resting shadows.
- Use Registrar Orange for at most one action or current stage on the screen.
- Status remains understandable in words, not color alone.
- Do not change document-type fields, business rules, server actions, or CRUD behavior.
- Preserve the existing table and add/edit dialog workflow.

## Review Focus

- **Phone-width action access:** verify the mobile card layout shows all actions without horizontal scrolling and touch targets remain usable.
- **Long content:** verify long document names/descriptions remain legible without breaking the table layout.
- **Price clarity:** verify PHP prices display consistently with two decimal places and tabular digits.
- **Mutation feedback:** verify create, edit, delete, enable/disable, and pending/disabled states remain apparent and unchanged.
- **Keyboard and assistive technology:** verify icon-only edit/delete buttons have item-specific accessible names and retain visible focus.

---

### Task 1: Polish the document-types manager

**Files:**
- Modify: `src/app/(admin)/admin/document-types/DocumentTypesManager.tsx`

**Interfaces:**
- Consumes: the existing `DocumentType` and `DocumentTypesManagerProps` types and current CRUD callbacks/mutations.
- Produces: no new public interface; preserve the component export and server-action signatures.

- [x] **Step 1: Refine the page header and table layout**

  Use the existing compact admin spacing and type scale. Let the title/action group wrap cleanly at narrow widths. Keep the semantic table at desktop sizes, with a muted header, deliberate column proportions, right-aligned prices, and a right-aligned action group. Render a compact card layout below `lg`, with name, description, price, status, and all current row actions visible without horizontal scrolling.

- [x] **Step 2: Clarify row values and controls**

  Render prices with `Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", minimumFractionDigits: 2, maximumFractionDigits: 2 })` and apply `font-mono tabular-nums` to price cells. Add item-specific `aria-label` values to the icon-only edit and delete buttons (for example, `Edit ${type.name}` and `Delete ${type.name}`). Keep button variants, status words, and mutation behavior intact; preserve visible focus styles and make action targets comfortable on phones without inflating desktop density.

- [x] **Step 3: Verify automated checks**

  Run `npm run lint -- 'src/app/(admin)/admin/document-types/DocumentTypesManager.tsx'` and `npm test`.
  Expected: lint succeeds and the existing Vitest suite passes.

- [x] **Step 4: Verify responsive layouts**

  Captured the populated manager with Brave at 390×844, 768×1024, 1024×900, and 1440×900 through a temporary mock-data preview route. Confirmed phone and tablet widths use visible mobile cards and wide screens use the table. The preview route was removed afterward.

  **Not exercised:** CRUD mutations and dialogs were not clicked, to avoid writing mock records through the server actions. The protected admin route itself redirects a fresh browser session to sign-in.

- [x] **Step 5: Run the design detector and review the diff**

  Run `./.agents/skills/impeccable/scripts/impeccable detect --json --changed` once after edits, then run `git diff --check` and inspect the final source diff. Resolve any real findings without broadening the scope.
