# Payment Method Pills Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Filter pending and historical payments by method beside search.

**Architecture:** Share URL parsing between prefetch and the client. Filter in
Prisma before pagination and reuse the existing status button group.

**Tech Stack:** Next.js, React, Prisma, Vitest.

**Spec:** [Payment method pills](../specs/2026-12-30-payment-method-pills-design.md)

## Global Constraints

Keep ledger totals global. Leave payment writes and checkout exceptions unchanged.

## Review Focus

- Pending stays Pending even with a stale status.
- GCash belongs under Online.
- Exceptions ignore method links.
- All clears only the method and resets the page.
- History has two distinctly labelled groups on small screens.

---

### Task 1: Filter the payment list

Under `src/app/(admin)/admin`:

- [x] Add cases in `queue-query.test.ts` and `requests/queue-prefetch.test.ts`
  for pending Cash, historical Online including GCash, invalid links and exceptions.
- [x] Run `npm test -- queue-query queue-prefetch` and confirm the new cases fail.
- [x] Normalize `queueFilters` in `requests/queue-filters.ts` and apply method
  in `getRequestPage` in `requests/actions.ts`. Rerun the tests.
- [x] Label `status-filter.tsx` groups and use `updateFilters` in
  `requests/RequestsManager.tsx` to replace the dropdown with All/Cash/Online.
- [x] Check both groups, page reset, search and mobile wrapping with synthetic data.
- [x] Run tests, lint and TypeScript, then commit the feature.
