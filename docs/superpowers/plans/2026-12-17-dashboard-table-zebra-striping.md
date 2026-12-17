# Dashboard Table Zebra Striping Implementation Plan

**Goal:** Make Accounts, Requests, Appointments, and Document Types easier to scan with consistent alternating row shading.

**Architecture:** Apply striping once in the shared `TableBody`. Keep hover and selected styles on `TableRow`.

**Tech stack:** React, shadcn/ui, Tailwind CSS v4.

**Spec:** [Dashboard table zebra striping design](../specs/2026-12-17-dashboard-table-zebra-striping-design.md)

## Shared table body

- [ ] In `src/components/ui/table.tsx`, apply `bg-muted/30` to even direct body rows, excluding `aria-hidden="true"` skeleton rows. Use `:where()` to keep the stripe less specific than existing hover and selection styles.
- [ ] Check that Tailwind emits the intended rule and that it applies to even data rows only. Headers, single-row empty states, and Accounts loading rows should stay unstriped.
- [ ] Run the existing tests, targeted lint, and `graphify update .`.
