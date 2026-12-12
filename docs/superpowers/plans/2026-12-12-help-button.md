# Help Button Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the floating `?` help button to every auth screen (except transient `callback`/`sign-out`), opening `/help` with the matching guide already expanded.

**Architecture:** A validated `?guide=<id>` deep-link contract on the existing help routes, a pure auth-path→guide mapping helper, and the landing page's inline floating `?` extracted into one shared `HelpButton` component used by landing + auth. Nothing else changes.

**Tech Stack:** Next.js 16 App Router, TypeScript, Tailwind, Radix accordion (`radix-ui`), lucide-react (not needed), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-12-help-button-design.md`

## Global Constraints

- Valid guide ids are exactly: `sign-in`, `otp`, `request`, `payment`, `tracking`, `notifications`, `pickup`, `troubleshooting`.
- Unknown/missing `?guide=` renders all topics collapsed, exactly as today — never an error or redirect loop.
- Floating `?` is 44px minimum touch target, safe-area aware, bottom-right, `aria-label="Help"`, visible focus; glyph `aria-hidden`.
- No new guide content, no header icons, no dashboard/inline changes, no new dependencies.
- `npm run lint` before committing; run `graphify update .` after code changes (AGENTS.md).

## Review Focus

1. Malformed `?guide=` (unknown id, empty, repeated param) — expect all topics collapsed, no crash, no redirect loop.
2. Signed-out user on `/help?guide=otp` stays on the public page; signed-in student is redirected to `/dashboard/help?guide=otp` with the guide preserved.
3. At 320px width on auth screens, the floating `?` never covers the form's submit button or the legal text (bottom clearance on the auth `main`).
4. Switching EN ↔ Filipino on a preselected guide keeps that guide expanded.
5. `callback`/`sign-out` auth screens show no `?`; landing page `?` looks and behaves exactly as before.

## File Structure

- Modify `src/app/help/guide-data.ts` — own the guide-id list, `HelpGuideId` type, `isHelpGuideId` validator; `Guide.id` becomes `HelpGuideId`.
- Create `src/lib/help-links.ts` — pure `helpGuideForAuthPath()` mapping (unit-testable without React, matching `src/lib/payment-rules.ts` pattern).
- Create `src/components/help-button.tsx` — the shared floating `?` link.
- Modify `src/app/help/help-guides.tsx` + `help-content.tsx` — accept and render a preselected guide.
- Modify `src/app/help/page.tsx` + `src/app/(student)/dashboard/help/page.tsx` — read/validate `?guide=`, preserve it across the student redirect.
- Modify `src/app/page.tsx` — replace the inline floating `?` with `<HelpButton />`.
- Modify `src/app/auth/[path]/page.tsx` — mount `<HelpButton>` with the mapped guide; add bottom clearance.

---

### Task 1: Guide-id type, validator, and auth-path mapping

**Files:**
- Modify: `src/app/help/guide-data.ts`
- Create: `src/lib/help-links.ts`
- Test: `src/lib/help-links.test.ts` (also extend `src/app/help/guides.test.ts` expectations only if typing breaks them; existing assertions must keep passing)

**Interfaces:**
- Produces: `HELP_GUIDE_IDS` (readonly tuple of the 8 ids), `type HelpGuideId`, `isHelpGuideId(value: unknown): value is HelpGuideId` in `guide-data.ts`; `Guide.id: HelpGuideId`.
- Produces: `helpGuideForAuthPath(path: string): HelpGuideId` in `src/lib/help-links.ts` (type-only import from `@/app/help/guide-data`).

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { helpGuideForAuthPath } from './help-links';
import { isHelpGuideId } from '@/app/help/guide-data';

describe('helpGuideForAuthPath', () => {
  it.each(['sign-in', 'sign-up', 'two-factor', 'magic-link', 'accept-invitation'])(
    'maps %s to the sign-in guide', (path) => {
      expect(helpGuideForAuthPath(path)).toBe('sign-in');
    });
  it.each(['email-otp', 'email-verification'])('maps %s to otp', (path) => {
    expect(helpGuideForAuthPath(path)).toBe('otp');
  });
  it.each(['forgot-password', 'reset-password', 'recover-account'])(
    'maps %s to troubleshooting', (path) => {
      expect(helpGuideForAuthPath(path)).toBe('troubleshooting');
    });
  it('defaults unknown paths to sign-in', () => {
    expect(helpGuideForAuthPath('whatever')).toBe('sign-in');
  });
});

describe('isHelpGuideId', () => {
  it('accepts the eight ids and rejects everything else', () => {
    expect(isHelpGuideId('otp')).toBe(true);
    expect(isHelpGuideId('xyz')).toBe(false);
    expect(isHelpGuideId('')).toBe(false);
    expect(isHelpGuideId(undefined)).toBe(false);
    expect(isHelpGuideId(['otp'])).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/lib/help-links.test.ts`
Expected: FAIL (module/exports not found).

- [ ] **Step 3: Implement the validator in `src/app/help/guide-data.ts`**

Add `HELP_GUIDE_IDS` as a const tuple in the existing guide order, `HelpGuideId`, and `isHelpGuideId`; change `Guide.id` from `string` to `HelpGuideId`. Both `guides.en.ts`/`guides.fil.ts` already use only these ids, so no content change.

- [ ] **Step 4: Implement `helpGuideForAuthPath` in `src/lib/help-links.ts`**

Exact mapping per the spec's Components section; default `'sign-in'`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm test -- src/lib/help-links.test.ts src/app/help/guides.test.ts`
Expected: PASS (existing guide alignment/integrity tests unchanged).

- [ ] **Step 6: Commit**

```bash
git add src/app/help/guide-data.ts src/lib/help-links.ts src/lib/help-links.test.ts
git commit -m "feat: add help guide ids and auth path mapping"
```

---

### Task 2: Preselect a guide on the help routes

**Files:**
- Modify: `src/app/help/help-guides.tsx`
- Modify: `src/app/help/help-content.tsx`
- Modify: `src/app/help/page.tsx`
- Modify: `src/app/(student)/dashboard/help/page.tsx`

**Interfaces:**
- Consumes: `HelpGuideId`, `isHelpGuideId` from Task 1.
- Produces: `HelpGuides({ initialGuide?: HelpGuideId })`; `HelpContent({ initialLanguage: HelpLanguage; initialGuide?: HelpGuideId })`. Pages validate the raw param before passing, so these props only ever receive a valid id or `undefined`.

- [ ] **Step 1: Thread the prop through `HelpGuides`**

Accept `initialGuide?: HelpGuideId` and pass it to `HelpContent` alongside the existing cookie-derived `initialLanguage`. No other behaviour change.

- [ ] **Step 2: Implement preselection in `HelpContent`**

Make the `Accordion` controlled: `const [openGuides, setOpenGuides] = useState<string[]>(initialGuide ? [initialGuide] : [])`, `value={openGuides}`, `onValueChange={setOpenGuides}` (language switch already preserves state, now via this same state). Add `id={id}` to each `AccordionItem` (keep existing `scroll-mt-20`). In a mount-only `useEffect`, if `initialGuide`, call `document.getElementById(initialGuide)?.scrollIntoView({ block: 'start' })` — no focus change.

- [ ] **Step 3: Read and validate `?guide=` in both help pages**

`src/app/help/page.tsx`: accept `searchParams: Promise<{ guide?: string | string[] }>`, compute `const guide = isHelpGuideId(rawGuide) ? rawGuide : undefined`, and redirect students to `` `/dashboard/help${guide ? `?guide=${guide}` : ''}` ``; signed-out render passes `initialGuide={guide}` to `<HelpGuides />`.
`dashboard/help/page.tsx`: accept the same `searchParams`, validate identically, pass `initialGuide`.

- [ ] **Step 4: Run tests and lint**

Run: `npm test` then `npm run lint`
Expected: PASS, no lint errors.

- [ ] **Step 5: Manual verification (dev server, signed out)**

Run: `npm run dev`, open `/help?guide=otp` → OTP guide expanded and in view; `/help?guide=xyz` and `/help` → all collapsed; switch to Filipino → OTP stays expanded (Review Focus 1, 2, 4). Then sign in as a student, open `/help?guide=payment` → lands on `/dashboard/help?guide=payment` with payment expanded.

- [ ] **Step 6: Commit**

```bash
git add src/app/help/help-guides.tsx src/app/help/help-content.tsx src/app/help/page.tsx "src/app/(student)/dashboard/help/page.tsx"
git commit -m "feat: preselect help guide from guide query param"
```

---

### Task 3: Shared floating `HelpButton` on landing and auth

**Files:**
- Create: `src/components/help-button.tsx`
- Modify: `src/app/page.tsx` (remove inline `?` lines 25–34 and the now-unused `Link` import if unused elsewhere in the file)
- Modify: `src/app/auth/[path]/page.tsx`

**Interfaces:**
- Consumes: `HelpGuideId`, `helpGuideForAuthPath` from Task 1.
- Produces: `HelpButton({ guide }: { guide?: HelpGuideId })` — server-compatible (no hooks), renders a Next `Link` to `/help` or `/help?guide=<guide>` labelled "Help".

- [ ] **Step 1: Create `HelpButton` by extracting the landing markup**

Copy the exact landing-page classes/structure (fixed bottom-right, `calc(0.75rem + env(safe-area-inset-bottom))`, size-11 target, size-9 filled circle with `?`) into the component; `href` is `/help?guide=${guide}` when `guide` is given else `/help`; keep `aria-label="Help"` and `title="Help"`; glyph span stays `aria-hidden`.

- [ ] **Step 2: Use it on the landing page**

Replace the inline `Link` block in `src/app/page.tsx` with `<HelpButton />`; remove the `next/link` import if nothing else in the file uses it. Visual result must be identical (Review Focus 5).

- [ ] **Step 3: Mount it on auth screens with bottom clearance**

In `src/app/auth/[path]/page.tsx`, render below `</main>` (sibling, like landing):
`{!["callback", "sign-out"].includes(path) && <HelpButton guide={helpGuideForAuthPath(path)} />}`.
Add bottom clearance so the `?` never covers the submit button/legal text: change the `main` padding from `py-6 sm:py-12` to `pt-6 pb-20 sm:pt-12 sm:pb-20` (Review Focus 3).

- [ ] **Step 4: Run full verification**

Run: `npm test`, `npm run lint`, `npm run build` separately.
Expected: all pass; `/help` and `/dashboard/help` present in build output.

- [ ] **Step 5: Manual verification (dev server, 320px + desktop)**

For each of `sign-in`, `sign-up`, `email-otp`, `forgot-password`: `?` visible bottom-right, ≥44px, keyboard-focusable with visible ring; tap → mapped guide expanded. `callback`/`sign-out` → no `?`. Scroll a tall auth form on a 320px viewport → submit button and legal copy clear the `?`. Landing page `?` unchanged.

- [ ] **Step 6: Update graph and commit**

```bash
graphify update .
git add src/components/help-button.tsx src/app/page.tsx "src/app/auth/[path]/page.tsx" graphify-out
git commit -m "feat: add floating help button to auth screens"
```
