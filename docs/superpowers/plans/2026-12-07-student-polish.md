# Student polish implementation plan

> **For agentic workers:** Use subagent-driven development or native execution. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish the existing landing and student dashboard polish with accurate copy, consistent request badges, and useful loading and recovery screens.

**Architecture:** Keep the existing Next.js route structure. Share the request badge between the public example and the live tracker; use App Router conventions for fallbacks.

**Tech Stack:** Next.js 16, TypeScript, Tailwind CSS, existing shadcn/ui components.

**Spec:** The approved low-risk batch in the branch review.

## Global constraints

Preserve the existing request, payment, and booking behavior. Format only the files in this batch. Make focused conventional commits locally.

## Review focus

- The public example uses the real reference format.
- The FAQ describes only processing options available in the app.
- Unknown statuses retain their label and use a neutral badge.
- Loading views have an accessible status and fit a mobile viewport.
- Root-layout failures offer recovery without depending on layout providers.

### 1. Finish the existing polish

- [x] In `src/components/landing/hero-section.tsx`, use `formatRequestReference(2026, 418)` for the sample. Remove the rush-service promise in `src/components/landing/faq-section.tsx`.
- [x] Remove the unused imports in `src/app/layout.tsx` and `src/app/(legal)/data-protection/page.tsx`. Format changed TSX files with Prettier.
- [x] Run lint, review staged paths, and commit public and student UI changes separately.

### 2. Share request status presentation

- [x] Move the transaction status color map to `src/components/dashboard/request-status-badge.tsx`. Accept `status` and a display label, retaining neutral styling for unknown statuses.
- [x] Render it in `src/components/landing/hero-section.tsx` and `src/app/(student)/dashboard/transactions/page.tsx`. Check Ready, Rejected, and unknown status labels. Commit the extraction.

### 3. Add route fallbacks

- [x] Add `loading.tsx` to `src/app/(student)/dashboard/transactions/` and `src/app/(student)/dashboard/requests/[id]/`, using tracker-card and request-step shapes respectively.
- [x] Add `src/app/not-found.tsx` with a home link, `src/app/error.tsx` with retry, and a standalone `src/app/global-error.tsx` with its own document shell and recovery action. Do not render internal error messages.
- [x] Check the 404 response and fallback actions, run the unit suite, TypeScript, lint, formatting, and the production build. Commit the fallbacks and verify the final working tree.
