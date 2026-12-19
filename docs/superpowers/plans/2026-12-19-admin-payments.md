# Admin Payments Implementation Plan

**Goal:** Give staff separate document and payment queues.

**Architecture:** Share the list and record shell. Derive actions from the route
and keep existing server mutations.

**Tech Stack:** Next.js, React Query, shadcn/ui, Vitest.

**Spec:** ../specs/2026-12-19-admin-payments-design.md

## Global Constraints

Keep existing admin guards, appointment and account links, and Manila dates.

## Review Focus

Old bookmarks, missing payments, long references, filtered returns and refunds.

### Navigation

- [x] Update `workspace.test.ts` for legacy view and linked record URLs.
- [x] Implement routes in `workspace-links.ts`, `payments/page.tsx` and
  `requests/page.tsx`; connect dashboard and sidebar.

### Queue and details

- [x] Adapt `RequestsManager.tsx` for route-specific filters and mobile rows.
- [x] Split actions in `RequestRecordDialog.tsx`; check read-only receipts and refunds.
- [x] Run Vitest, TypeScript, lint and browser checks.
