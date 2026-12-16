# Account Settings Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking. (Not installed in this environment — implemented directly as a small change.)

**Goal:** Give `/account/*` pages an app-owned sticky header bar with left Back navigation (role-home fallback) and our own Account/Security nav, keeping better-auth-ui cards untouched via `AccountView hideNav`.

**Architecture:** Pure helpers in `src/lib/account-shell.ts` (section labels + back-fallback decision, unit-tested). A client shell component owns the bar/nav and `main` landmark. `account/layout.tsx` resolves the role home server-side with the fresh-session pattern; `account/[path]/page.tsx` drops its container and passes `hideNav`.

**Tech Stack:** Next.js 16 App Router, TypeScript, Tailwind v4, lucide-react, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-16-account-settings-shell-design.md`

## Global Constraints

- Back on the left; mobile bar = Back + section title + theme toggle (no breadcrumb), desktop adds breadcrumb (role home › section). 44px touch targets on mobile.
- Back = `router.back()` when history exists, else role home (`getRoleHome`: user `/dashboard`, admin `/admin`, superadmin `/superadmin/accounts`).
- No avatar menu / bell in the bar; theme toggle only on the right.
- No changes to settings cards/forms, `AuthUIProvider`, `/dashboard/*`, or the generated non-settings/security account routes' behaviour.
- Exactly one `<main>` landmark on account pages (moved into the shell).

## File Structure

- Create `src/lib/account-shell.ts` — `ACCOUNT_SECTIONS`, `accountSectionForSegment()`, `labelForSegment()`, `roleHomeLabel()`, `resolveBackAction()`.
- Create `src/lib/account-shell.test.ts` — unit tests for the helpers.
- Create `src/components/account/account-shell.tsx` — client sticky bar + mobile segmented nav + desktop left nav + `<main>`.
- Modify `src/app/account/layout.tsx` — resolve role home/label, render shell.
- Modify `src/app/account/[path]/page.tsx` — `hideNav`, no container/main (shell provides both).

---

### Task 1: Pure helpers + tests (test-first)

- [x] Write failing tests for section lookup/labels, role-home labels, and back-action decision (`historyLength > 1 → back`, else push fallback).
- [x] Implement `src/lib/account-shell.ts` to pass.

### Task 2: Account shell component

- [x] Implement `AccountShell` per spec (header, breadcrumb desktop-only, mobile title, segmented nav `md:hidden`, desktop nav `hidden md:block`, active `aria-current`).
- [x] Back button uses `resolveBackAction(window.history.length)`; `ArrowLeft` icon `aria-hidden`.

### Task 3: Layout + page wiring

- [x] `layout.tsx`: keep session guard; resolve role home via `requireFreshSession` + `normalizeRole`/`getRoleHome` (fallback `/dashboard` on guard errors, e.g. banned users — downstream layouts still gate).
- [x] `[path]/page.tsx`: render `<AccountView path={path} hideNav />` only.

### Task 4: Verify

- [x] `npx vitest run src/lib/account-shell.test.ts`
- [x] `npx eslint` on touched files.
- [x] Manual route check (dev server): `/account/settings` + `/account/security` mobile/desktop, back from avatar-menu arrival and direct URL.
