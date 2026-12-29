# PWA Installation and Offline Fallback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let students install OneClick Credentials and retry a failed offline launch safely.

**Architecture:** Next.js publishes a manifest and icons. A persistent client component handles installation events and registers a service worker. The worker uses the network for navigations and stores just one public fallback.

**Tech Stack:** Next.js 16 App Router, TypeScript, React, shadcn/ui, browser APIs, Vitest.

**Spec:** [Approved design](../specs/2026-12-29-pwa-install-offline-design.md)

## Global Constraints

- HTTPS, standalone launch at `/dashboard`, existing authentication and role redirects.
- Optional installation; no push notifications, offline submissions or payment retries.
- Only the public offline document may enter the worker cache. Preserve HTTP errors and redirects.

## Review Focus

- Expired session on launch: follow the existing sign-in redirect.
- Closed mobile drawer: retain the browser install event until a student taps.
- Dismissed prompt: never reuse a consumed prompt or report installation.
- Failed POST or API fetch: never substitute HTML or replay the request.
- Offline deep link: retry the original path and query after reconnection.

---

### Task 1: Launch identity

**Files:** Create `src/app/manifest.ts`, `public/pwa/{192,512,maskable}.png`,
`src/app/apple-icon.png` and `src/app/manifest.test.ts`.

**Interface:** `manifest(): MetadataRoute.Manifest` → `/manifest.webmanifest`.

- [ ] Test `expect(manifest()).toMatchObject({name: 'OneClick Credentials', start_url: '/dashboard', scope: '/', display: 'standalone'})`. Assert declared PNG sizes match files.
- [ ] Run `npm test -- src/app/manifest.test.ts`; expect missing module.
- [ ] Render `public/icon.svg` at 192, 512, mask-safe 512 and Apple 180 pixels. Set short name `OneClick` and theme/background `#fafafa`.
- [ ] Repeat test; expect pass. Open `/dashboard` signed out and confirm sign-in; verify role redirects with test accounts.
- [ ] Lint and commit `feat: add standalone app manifest and icons`.

### Task 2: Installation menu

**Files:** Create `src/components/pwa-provider.tsx`, `src/components/install-app.tsx`,
`src/components/install-app.test.tsx`; edit `src/app/layout.tsx`,
`src/components/app-sidebar.tsx`, `src/components/workspace-sidebar.tsx`.

**Interface:** `PwaProvider({children}: {children: React.ReactNode})` owns prompt state.
`InstallApp()` consumes it via `useInstallApp()`; `WorkspaceNavGroup.actions?: React.ReactNode`
renders after links. Only the student Account group supplies the action.

- [ ] Test event arrival before menu mount, then tap twice with dismissal: `expect(prompt).toHaveBeenCalledTimes(1)`. Assert `Install app` disappears in standalone mode and after `appinstalled`. Assert Safari instructions contain `Add to Home Screen`.
- [ ] Run `npm test -- install-app workspace-sidebar`; expect missing component.
- [ ] Mount provider in root layout. Capture and clean up browser events. Prompt only on tap; otherwise offer Chrome Android menu or iPhone Safari Share instructions where supported. Hide unsupported actions.
- [ ] Repeat tests; expect pass. Check keyboard access and drawer dismissal on mobile.
- [ ] Lint and commit `feat: offer installation in the student account menu`.

### Task 3: Offline launch and recovery

**Files:** Create `public/sw.js`, `public/offline.html`, `src/lib/service-worker.test.ts`;
edit `src/components/pwa-provider.tsx`.

**Interface:** Register `/sw.js` in production on supported secure origins. Cache
`/offline.html` in `oneclick-offline-v1`; delete only obsolete `oneclick-offline-` caches.

- [ ] Exercise worker listeners with mocked fetch and Cache Storage. Assert `expect(respondWith).not.toHaveBeenCalled()` for POST, API, cross-origin and non-navigation requests. Verify 403, 500 and redirects pass through; only rejected navigations receive fallback. Assert only `/offline.html` is cached.
- [ ] Run `npm test -- service-worker`; expect missing worker.
- [ ] Implement network-first same-origin GET document handling excluding `/api` and descendants. Use the spec copy and a `Try again` button wired with `addEventListener` to reload the original URL. Keep all assets inline. Registration failure must leave online use intact.
- [ ] Run `npm test`, `npm run lint`, `npm run build`; expect success. On a production build inspect cache contents, disconnect and reload a dashboard URL with a query, reconnect and retry. Verify online requests and sandbox payments. Check installation and launch on Android and instructions on iPhone when available.
- [ ] Run `graphify update .` and commit `feat: provide a private-data-free offline fallback`.
