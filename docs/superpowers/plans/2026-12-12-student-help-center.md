# Student Help Center Implementation Plan

> **Implementation record:** This is the original plan. Later decisions in the
> [current design](../specs/2026-12-12-student-help-center-design.md) supersede its
> entry points, naming and English-only scope. The landing page links to `/help`; signed-in students
> use `/dashboard/help` from the sidebar. Both routes share `help-content.tsx`.
> Authentication and legal pages use `PublicHeader` without a floating button.
> `help-guides.tsx` reads the saved language; `help-content.tsx` switches between
> `guides.en.ts` and `guides.fil.ts` without closing expanded topics.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give students a public, illustrated, phone-friendly guide to eight common tasks.

**Architecture:** Render local English content in a Next.js server page with the existing Radix-backed accordion. Pair real mobile screenshots with inert examples for messages and codes. All three entry points share the same URL.

**Tech Stack:** Next.js 16 App Router, TypeScript, Tailwind, shadcn/ui, Next Image, Vitest.

**Spec:** [Approved design](../specs/2026-12-12-student-help-center-design.md)

## Global Constraints

- One public `/help` page, linked as “Student Help”; same guides signed in or out.
- Simple English now; Filipino translation comes later. Keep text separate from presentation.
- Eight collapsed topics, multiple open at once, single column, targets at least 44px high.
- No redirects, carousel, Next/Back controls, required zoom or nested menus.
- No real payments, student details, codes or live links in examples.
- No new dependencies, CMS, search, database changes or student workflow changes.
- Follow AGENTS.md, including graph-first exploration, `graphify update .` after code changes and `npm run lint` before commits.

## Review Focus

1. Incomplete profile: a disabled New Request has an explanation and a way forward.
2. Ready with an appointment: students check their booking instead of booking twice.
3. Missing or blocked images: text alone still identifies the control and next action.
4. Narrow screens with enlarged text: long headings wrap without hiding their indicators.
5. Signed-out or expired session: help remains available without an authentication loop.

---

## File map

- `src/app/help/guides.en.ts` — ordered content and localized visual descriptions.
- `src/app/help/guides.test.ts` — offline content and public asset integrity.
- `public/help/en/` — cropped annotated WebP files named by stable visual key.
- `src/app/help/guide-visual.tsx` — image and inert example rendering.
- `src/app/help/page.tsx` — public route, metadata and expandable guide list.
- `src/components/landing/footer-section.tsx`, `src/app/auth/[path]/page.tsx`,
  `src/components/app-sidebar.tsx` — entry points.

### Task 1: Verify the instructions and prepare the mobile illustrations

**Files:** Create `src/app/help/guides.en.ts`, `src/app/help/guides.test.ts`, `public/help/en/{key}.webp`.

**Interfaces:** Consumes current student UI and email copy. Export `guides: readonly Guide[]`,
`Guide { id: string; title: string; steps: readonly Step[] }`,
`Step { instruction: string; visual?: Visual; note?: string }` and the discriminated union
`Visual = { kind: 'capture'; key: string; alt: string; width: number; height: number } | { kind: 'example'; key: string; format: 'inbox' | 'email' | 'code' | 'notification'; label: string; heading: string; body: string; highlight: string }`.
Use `label: 'Example'`. Keys are lowercase kebab-case independent of step order.

- [ ] **1. Add the offline publication check** in `guides.test.ts`:

```ts
import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { guides } from './guides.en';

it('ships complete phone guides with readable steps and local illustrations', () => {
  expect(guides.map(g => g.id)).toEqual([
    'sign-in', 'otp', 'request', 'payment', 'tracking', 'notifications', 'pickup', 'troubleshooting',
  ]);
  for (const { steps } of guides) {
    expect(steps.some(s => s.visual)).toBe(true);
    for (const { instruction, visual } of steps) {
      expect(instruction.trim()).not.toBe('');
      if (!visual) continue;
      expect(visual.key).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      if (visual.kind === 'capture') {
        expect(visual.alt.trim()).not.toBe('');
        expect(existsSync(`public/help/en/${visual.key}.webp`)).toBe(true);
      } else {
        expect(visual.label).toBe('Example');
      }
    }
  }
});
```

- [ ] **2. Run** `npm test -- src/app/help/guides.test.ts`; expect unresolved `./guides.en`.
- [ ] **3. Trace the actual flows** with `npm run dev` at 390px width. Use a local fictional student and isolated fixtures for the actual components where necessary. Compare the sign-in and recovery views with `src/components/emails/otp-verification.tsx`, and the request flow in `src/app/(student)/dashboard/requests/[id]/` with `src/components/emails/document-request-status.tsx`. Check Transactions, the bell and the profile requirement against the mobile menu. Record only verified paths and statuses; omit unsupported OTP variants.
- [ ] **4. Capture the action screens** at 2× pixel density. Cover account setup, code entry, profile completion, New Request through confirmation, payment choice/handoff and return, Transactions, bell, booking and booking details. Stop before external checkout; use local fixture states for outcomes. Crop each action, add an arrow or outline without covering text, export optimized WebP and record final dimensions. Inspect every image for fictional data and legibility. Keep fixture routes and raw captures out of the shipped app.
- [ ] **5. Author `guides`** following all eight coverage items in the spec. Use one short instruction per visual action, optional text notes for warnings or branches, and matching fictional inbox, email, code and notification examples. Distinguish online and cash payment, pending vs confirmed, missing/expired codes, rejection and completion. Use verified recovery paths only.
- [ ] **6. Check both branches manually:** compare a disabled New Request against the profile instructions; compare Ready with and without an appointment against the pickup guide. Only the latter directs a student to book.
- [ ] **7. Run** `npm test -- src/app/help/guides.test.ts`; expect PASS with every referenced asset present.
- [ ] **8. Commit** content, tests and optimized assets as `feat: add illustrated student help content`.

### Task 2: Render the public guides

**Files:** Create `src/app/help/page.tsx`, `src/app/help/guide-visual.tsx`. Browser-test `/help`.

**Interfaces:** Consume Task 1's `guides` and `Visual`. Export `GuideVisual({ visual }: { visual: Visual }): React.JSX.Element` and default `HelpPage(): React.JSX.Element`. Produce `/help`, titled “Student Help”.

- [ ] **1. Establish the failing browser check:** with `npm run dev`, open `/help` signed out. Expect a missing page before implementation. After implementation, use these browser console assertions on initial load:

```js
const triggers = [...document.querySelectorAll('main [data-slot="accordion-trigger"]')];
console.assert(triggers.length === 8 && triggers.every(t =>
  t.getAttribute('aria-expanded') === 'false' && t.getBoundingClientRect().height >= 44));
console.assert(document.documentElement.scrollWidth <= innerWidth);
```

- [ ] **2. Implement `GuideVisual`** using `next/image` with local `/help/en/${visual.key}.webp`, intrinsic dimensions, responsive width and lazy loading. Render examples as semantic static figures with visible “Example” captions, matching the corresponding app/email styles. No form elements, links, session queries or mail dependencies.
- [ ] **3. Implement `HelpPage`** outside protected layouts. Use a compact brand link, `main#main-content`, “What do you need help with?” and `Accordion type="multiple"` from `@/components/ui/accordion`. Use stable topic values, full-width wrapping triggers, visible focus and chevrons, ordered steps with visuals directly below instructions. No forced mounting or eager loading of closed images.
- [ ] **4. Check phone and desktop interaction:** at 320px, 390px and 1280px run the assertions; at 320px enlarge text to 200% and recheck wrapping and overflow. Use Tab, Enter and Space to open two topics and close one. Expect visible focus, correct expanded states, the other still open and URL unchanged.
- [ ] **5. Check resilience:** block images and reload. Follow the OTP, request and pickup guides by text alone. Restore images and verify closed topics do not download captures initially, then inspect every open guide for readability and missing assets.
- [ ] **6. Commit** both render files as `feat: publish accessible expandable student guides`.

### Task 3: Connect the three entry points

**Files:** Modify `src/components/landing/footer-section.tsx:19-24`, `src/app/auth/[path]/page.tsx:46-59`, `src/components/app-sidebar.tsx:3-42`. Browser-test `/`, `/auth/sign-in`, `/dashboard`, `/help`.

**Interfaces:** Consume public `/help` from Task 2. Produce links named “Student Help”.

- [ ] **1. Verify the initial gap:** on each source page, check `document.querySelector('a[href="/help"]')?.textContent.trim() === 'Student Help'` with the mobile menu open where applicable. Expect false before changes.
- [ ] **2. Rename the existing landing footer Support link** from “Help Center” to “Student Help”; keep `/help`.
- [ ] **3. Add a Next Link** below `AuthView` before legal copy on `path === 'sign-in'`, outside form controls.
- [ ] **4. Add an enabled `CircleHelp` item** after Security in `studentNavigation`, independent of `canRequest`. Verify the student mobile drawer uses it.
- [ ] **5. Repeat the entry checks** and follow each link at phone and desktop widths. Expect the same eight guides. Clear the student session and reload `/help`; expect the page to stay accessible without redirects.
- [ ] **6. Run** `npm test`, `npm run lint` and `npm run build` separately. Expect passing tests, no lint errors and `/help` in the build output. Run `graphify update .` and inspect `git status --short` for unintended artifacts.
- [ ] **7. Commit** navigation and associated graph changes as `feat: link student help from landing, sign-in and dashboard`.
