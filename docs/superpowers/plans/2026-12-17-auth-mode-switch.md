# Auth Mode Switch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the buried sign-in/sign-up footer link with a top-of-card two-sided switch (Sign In left, Sign Up right) that dims the inactive side, slides a neutral curved thumb, swaps the form, and keeps real URLs and Back/Forward working.

**Architecture:** A small pure helper (`src/lib/auth-mode.ts`) owns mode parsing, URLs, copy, and click guards. A presentational client switch (`src/components/auth-mode-switch.tsx`) renders the two `<Link>` halves and thumb. A client shell (`src/components/auth-mode-card.tsx`) wraps the existing `AuthView` for only the sign-in/sign-up views, hides its stock footer, and swaps `view` while syncing the URL with `window.history.pushState` + `popstate`. `src/app/auth/[path]/page.tsx` selects the shell for credential views and leaves all other auth views on stock `AuthView`.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS v4, `@daveyplate/better-auth-ui` 3.4.0, Vitest 4 (node env, `renderToStaticMarkup`).

**Spec:** `docs/superpowers/specs/2026-12-17-auth-mode-switch-design.md`

## Global Constraints

- Only `/auth/sign-in` and `/auth/sign-up` get the switch; forgot/reset password, verify email, 2FA, callback, sign-out, accept-invitation keep stock `AuthView` and its footer.
- Switch is at the top of the card, full width, equal halves, 44px tall, curved corners from the radius scale (`rounded-xl` track, `rounded-lg` thumb) — not `rounded-full`.
- No Registrar Orange on the switch. Active = ink on paper, inactive label = `opacity-[0.65]`, full opacity on hover/focus.
- Motion: thumb 200ms `cubic-bezier(0.22,1,0.36,1)`; label opacity 150ms; heading + card content 180ms fade with 8px nudge from travel direction (forward=from right for sign-up, back=from left for sign-in). No entrance animation on first load.
- `prefers-reduced-motion: reduce`: all switch/panel transitions and animations off.
- Keep `/auth/sign-in` and `/auth/sign-up` as real URLs; preserve query string and hash; plain left-click switches in place; modified/middle clicks behave as normal links.
- Heading copy: “Welcome back” (sign-in) and “Create your account” (sign-up); keep package descriptions. Tab labels remain “Sign In” and “Sign Up”.
- Tokens only (`background`, `card`, `muted`, `foreground`, `border`, `ring`), light and dark themes.
- Before any UI edit in Task 3, read `.agents/skills/impeccable/reference/craft-floor.md`. After UI is finished run `.agents/skills/impeccable/scripts/impeccable detect --json --changed` once, and run `graphify update .` after code changes (AGENTS.md).

## Review Focus

- **Modified or middle click on the inactive tab** — expected: browser opens the other URL normally; handler must not intercept. Pinned by `isPlainLeftClick` cases in Task 1 and new-tab manual check in Task 3.
- **Query string / hash / Back-Forward** — clicking Sign Up on `/auth/sign-in?next=%2Fdashboard#top` lands on `/auth/sign-up?next=%2Fdashboard#top`, and Back/Forward shows the matching form and thumb. Pinned by `authModeHref` and `authModeFromPath` tests in Task 1 and the URL/history manual check in Task 3.
- **Other auth views** — forgot-password, two-factor, reset-password, etc. show no switch and keep their stock footer. Pinned by null-path cases in Task 1 and the other-views manual check in Task 3.
- **Rapid clicks / thumb accuracy** — double-clicking Sign Up from Sign In must end with Sign Up active, thumb fully right, never between sides. Pinned by mode→transform markup tests in Task 2 and rapid-click manual check in Task 3.
- **Reduced motion and first load** — deep links and refreshes render with no nudge/slide, and reduced-motion toggles switch instantly. Pinned by the CSS rules in Task 3 and reduced-motion/refresh manual checks in Task 3.

---

### Task 1: Auth mode helpers

**Files:**
- Create: `src/lib/auth-mode.ts`
- Test: `src/lib/auth-mode.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `AuthMode = "sign-in" | "sign-up"`; `AUTH_MODES`; `AUTH_MODE_COPY: Record<AuthMode, { label: string; heading: string; view: "SIGN_IN" | "SIGN_UP" }>`; `authModeFromPath(path: string): AuthMode | null`; `authModeHref(mode: AuthMode, search?: string, hash?: string): string`; `isPlainLeftClick(event: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; defaultPrevented: boolean }): boolean`.

- [ ] **Step 1: Write the failing test**

Create `src/lib/auth-mode.test.ts` exactly:

```ts
import { describe, expect, it } from "vitest";

import {
  AUTH_MODES,
  AUTH_MODE_COPY,
  authModeFromPath,
  authModeHref,
  isPlainLeftClick,
} from "./auth-mode";

const plainClick = {
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  defaultPrevented: false,
};

describe("authModeFromPath", () => {
  it.each([
    ["sign-in", "sign-in"],
    ["sign-up", "sign-up"],
    ["/auth/sign-in", "sign-in"],
    ["/auth/sign-up/", "sign-up"],
  ] as const)("resolves %s", (path, expected) => {
    expect(authModeFromPath(path)).toBe(expected);
  });

  it.each(["forgot-password", "/auth/reset-password", "/auth/two-factor", "/"])(
    "ignores non-credential path %s",
    (path) => {
      expect(authModeFromPath(path)).toBeNull();
    },
  );
});

describe("authModeHref", () => {
  it("builds the mode URL and keeps search and hash verbatim", () => {
    expect(authModeHref("sign-up", "?next=%2Fdashboard", "#top")).toBe(
      "/auth/sign-up?next=%2Fdashboard#top",
    );
    expect(authModeHref("sign-in")).toBe("/auth/sign-in");
  });
});

describe("isPlainLeftClick", () => {
  it("accepts an unmodified left click", () => {
    expect(isPlainLeftClick(plainClick)).toBe(true);
  });

  it.each([
    ["meta", { ...plainClick, metaKey: true }],
    ["ctrl", { ...plainClick, ctrlKey: true }],
    ["shift", { ...plainClick, shiftKey: true }],
    ["alt", { ...plainClick, altKey: true }],
    ["middle button", { ...plainClick, button: 1 }],
    ["already handled", { ...plainClick, defaultPrevented: true }],
  ])("ignores %s clicks", (_label, event) => {
    expect(isPlainLeftClick(event)).toBe(false);
  });
});

describe("auth mode copy", () => {
  it("maps each mode to its AuthView view and heading", () => {
    expect(AUTH_MODES).toEqual(["sign-in", "sign-up"]);
    expect(AUTH_MODE_COPY["sign-in"]).toMatchObject({
      label: "Sign In",
      heading: "Welcome back",
      view: "SIGN_IN",
    });
    expect(AUTH_MODE_COPY["sign-up"]).toMatchObject({
      label: "Sign Up",
      heading: "Create your account",
      view: "SIGN_UP",
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/lib/auth-mode.test.ts`
Expected: FAIL — cannot resolve `./auth-mode`.

- [ ] **Step 3: Implement the helper**

Create `src/lib/auth-mode.ts`:

```ts
export type AuthMode = "sign-in" | "sign-up";

export const AUTH_MODES = ["sign-in", "sign-up"] as const satisfies readonly AuthMode[];

export const AUTH_MODE_COPY: Record<
  AuthMode,
  { label: string; heading: string; view: "SIGN_IN" | "SIGN_UP" }
> = {
  "sign-in": { label: "Sign In", heading: "Welcome back", view: "SIGN_IN" },
  "sign-up": { label: "Sign Up", heading: "Create your account", view: "SIGN_UP" },
};

export function authModeFromPath(path: string): AuthMode | null {
  const segment = path.replace(/\/+$/, "").split("/").pop();
  return segment === "sign-in" || segment === "sign-up" ? segment : null;
}

export function authModeHref(mode: AuthMode, search = "", hash = ""): string {
  return `/auth/${mode}${search}${hash}`;
}

export function isPlainLeftClick(event: {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
}): boolean {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey &&
    !event.defaultPrevented
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/lib/auth-mode.test.ts`
Expected: PASS (all cases).

- [ ] **Step 5: Commit**

```bash
git add src/lib/auth-mode.ts src/lib/auth-mode.test.ts
git commit -m "feat(auth): add auth mode helpers"
```

---

### Task 2: Segmented switch component

**Files:**
- Create: `src/components/auth-mode-switch.tsx`
- Test: `src/components/auth-mode-switch.test.tsx`

**Interfaces:**
- Consumes: Task 1’s `AuthMode`, `AUTH_MODES`, `AUTH_MODE_COPY`, `authModeHref`; `cn` from `@/lib/utils`.
- Produces: `AuthModeSwitch({ mode, onSelect }: { mode: AuthMode; onSelect: (mode: AuthMode, event: React.MouseEvent<HTMLAnchorElement>) => void })`. Root is `<nav aria-label="Sign in or sign up">`; active `<Link>` has `aria-current="page"`; thumb has `data-mode` and `data-auth-thumb`.

- [ ] **Step 1: Write the failing test**

Create `src/components/auth-mode-switch.test.tsx`:

```tsx
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { AuthModeSwitch } from "./auth-mode-switch";

describe("AuthModeSwitch", () => {
  it("renders Sign In then Sign Up links and marks Sign Up active with the thumb right", () => {
    const html = renderToStaticMarkup(
      <AuthModeSwitch mode="sign-up" onSelect={() => {}} />,
    );

    expect(html).toContain('aria-label="Sign in or sign up"');
    expect(html.indexOf('href="/auth/sign-in"')).toBeLessThan(
      html.indexOf('href="/auth/sign-up"'),
    );
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/href="\/auth\/sign-up"[^>]*aria-current="page"/);
    expect(html).toContain('data-mode="sign-up"');
    expect(html).toContain("translate-x-full");
  });

  it("marks Sign In active with the thumb left", () => {
    const html = renderToStaticMarkup(
      <AuthModeSwitch mode="sign-in" onSelect={() => {}} />,
    );

    expect(html).toMatch(/href="\/auth\/sign-in"[^>]*aria-current="page"/);
    expect(html).toContain('data-mode="sign-in"');
    expect(html).toContain("translate-x-0");
    expect(html).not.toContain("translate-x-full");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/components/auth-mode-switch.test.tsx`
Expected: FAIL — cannot resolve `./auth-mode-switch`.

- [ ] **Step 3: Implement `AuthModeSwitch`**

Create `src/components/auth-mode-switch.tsx` as a `"use client"` component exporting `AuthModeSwitch({ mode, onSelect }: { mode: AuthMode; onSelect: (mode: AuthMode, event: MouseEvent<HTMLAnchorElement>) => void })`.

Required markup and classes (tests pin the attributes and transforms):

- Root: `<nav aria-label="Sign in or sign up">` with `relative grid h-11 w-full grid-cols-2 rounded-xl border border-border bg-muted p-1` (no `overflow-hidden`; it would clip focus rings).
- Thumb: `<span aria-hidden="true" data-mode={mode} data-auth-thumb>` with `pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg border border-border bg-background transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none`; `translate-x-full` when sign-up, `translate-x-0` when sign-in.
- Two `next/link` `<Link>` elements in `AUTH_MODES` order with `href={`${authModeHref(item)}${locationSuffix}`}`, `aria-current={active ? "page" : undefined}`, `data-auth-tab`, and `onClick={(event) => onSelect(item, event)}`. Classes: `relative z-10 flex h-full items-center justify-center rounded-lg px-3 text-sm font-medium text-foreground outline-none transition-opacity duration-150 hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none`, plus `opacity-100` when active and `opacity-[0.65]` when inactive. Label is `AUTH_MODE_COPY[item].label`.
- `locationSuffix`: a `useState("")` filled in a mount `useEffect` with `${window.location.search}${window.location.hash}`, so server markup uses plain `/auth/...` hrefs and hydrated modified/new-tab clicks carry query/hash. Plain clicks are intercepted by the parent.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/components/auth-mode-switch.test.tsx`
Expected: PASS (both cases).

- [ ] **Step 5: Commit**

```bash
git add src/components/auth-mode-switch.tsx src/components/auth-mode-switch.test.tsx
git commit -m "feat(auth): add segmented auth mode switch"
```

---

### Task 3: Wire the auth card and motion

**Files:**
- Create: `src/components/auth-mode-card.tsx`
- Modify: `src/app/auth/[path]/page.tsx`
- Modify: `src/app/globals.css`
- Test: browser/manual checks (no new test file; Tasks 1–2 own pure logic)

**Interfaces:**
- Consumes: Task 1 helpers; Task 2 `AuthModeSwitch`; `AuthView`, `AuthViewClassNames` from `@daveyplate/better-auth-ui`; server page’s `authLocalization`.
- Produces: `AuthModeCard({ initialMode, redirectTo, classNames, descriptions }: { initialMode: AuthMode; redirectTo: string; classNames: AuthViewClassNames; descriptions: Record<AuthMode, string> })`; wrapper class `auth-mode-card`, `data-direction="forward" | "back"` only after an animated mode change.

**Before editing any UI file in this task, read `.agents/skills/impeccable/reference/craft-floor.md`.**

- [ ] **Step 1: Create `src/components/auth-mode-card.tsx`**

Create `src/components/auth-mode-card.tsx` as a `"use client"` component exporting `AuthModeCard({ initialMode, redirectTo, classNames, descriptions }: AuthModeCardProps)` with `AuthModeCardProps = { initialMode: AuthMode; redirectTo: string; classNames: AuthViewClassNames; descriptions: Record<AuthMode, string> }`.

Behavior to implement:

- State: `mode` initialized from `initialMode`; `direction: "forward" | "back" | null` initialized `null`.
- `selectMode(next, event)`: return without calling `preventDefault` unless `isPlainLeftClick(event)`; otherwise call `event.preventDefault()`, return if `next === mode`, then `window.history.pushState(null, "", authModeHref(next, window.location.search, window.location.hash))`, set direction (`"forward"` for sign-up, `"back"` for sign-in), and set mode.
- `useEffect` (`[mode]` dependency): listen for `popstate`; read `authModeFromPath(window.location.pathname)`; if it is a different mode, set direction by the same sign-up=forward / sign-in=back rule and set mode; clean up the listener.
- Render a wrapper `<div className="auth-mode-card w-full" data-direction={direction ?? undefined}>` around `<AuthView socialLayout="vertical" redirectTo={redirectTo} view={AUTH_MODE_COPY[mode].view} ... />`. Do not pass `path`; `view` drives the form.
- `cardHeader`: a `grid w-full gap-4` wrapper containing `<AuthModeSwitch mode={mode} onSelect={selectMode} />`, then a `<div data-auth-heading className="grid gap-1.5">` with `<h1 className="text-2xl leading-none font-semibold tracking-tight">{AUTH_MODE_COPY[mode].heading}</h1>` and `<p className="text-xs text-muted-foreground md:text-sm">{descriptions[mode]}</p>`.
- `classNames`: spread the `classNames` prop and set `footer: cn(classNames.footer, "hidden")`. `AuthView` renders its stock footer link only when credentials + sign-up are enabled; `hidden` (tailwind-merged after `flex`) removes it for these two views; `cardFooter` is not passed.
- `window.history.pushState` uses Next’s App Router history integration (restores the same tree/URL without fetching), so the card and thumb state stay mounted.

- [ ] **Step 2: Update `src/app/auth/[path]/page.tsx`**

Keep the existing imports and legal paragraph/HelpButton structure; make these changes:

- Import `AuthModeCard` from `@/components/auth-mode-card` and `authModeFromPath` from `@/lib/auth-mode`; import `type AuthViewClassNames` alongside `AuthView`.
- Lift the existing `AuthView` `classNames` object (values below) into a module-level constant `authViewClassNames`: `base: "w-full max-w-none"`, `content: "grid-cols-1 wrap-anywhere"`, `title: "text-2xl font-semibold tracking-tight"`, `form: { input: "min-h-11 border-auth-input text-base", button: "h-auto min-h-11 py-2 whitespace-normal" }`.
- Delete `credentialView` and the old inline `cardHeader`.
- Compute `const credentialMode = authModeFromPath(path);` and render at the top of `<main>`:
  - If `credentialMode`: `<AuthModeCard initialMode={credentialMode} redirectTo="/dashboard" classNames={authViewClassNames} descriptions={{ "sign-in": authLocalization.SIGN_IN_DESCRIPTION, "sign-up": authLocalization.SIGN_UP_DESCRIPTION }} />`.
  - Otherwise: the stock `<AuthView socialLayout="vertical" redirectTo="/dashboard" path={path} classNames={authViewClassNames} />`.

Net effect: non-credential paths keep stock `AuthView` and its footer unchanged.

- [ ] **Step 3: Add panel motion and reduced-motion rules to `src/app/globals.css`**

After the `@layer utilities { ... }` block, before the existing `@media (prefers-reduced-motion: reduce)` block, add:

```css
@keyframes auth-panel-from-right {
  from {
    opacity: 0;
    transform: translateX(8px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes auth-panel-from-left {
  from {
    opacity: 0;
    transform: translateX(-8px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

.auth-mode-card[data-direction="forward"] [data-slot="card-content"],
.auth-mode-card[data-direction="forward"] [data-auth-heading] {
  animation: auth-panel-from-right 180ms cubic-bezier(0.22, 1, 0.36, 1);
}

.auth-mode-card[data-direction="back"] [data-slot="card-content"],
.auth-mode-card[data-direction="back"] [data-auth-heading] {
  animation: auth-panel-from-left 180ms cubic-bezier(0.22, 1, 0.36, 1);
}
```

Inside the existing `@media (prefers-reduced-motion: reduce)` block, add:

```css
  .auth-mode-card [data-slot="card-content"],
  .auth-mode-card [data-auth-heading] {
    animation: none !important;
  }
  .auth-mode-card [data-auth-thumb],
  .auth-mode-card [data-auth-tab] {
    transition: none !important;
  }
```

(`[data-slot="card-content"]` comes from the package’s `CardContent`; changing `data-direction` changes the animation name and restarts it. Without `data-direction` on first render, no animation runs. The thumb has `motion-reduce:transition-none` plus this global override.)

- [ ] **Step 4: Run static checks**

Run: `npm run lint && npm test`
Expected: PASS, including Tasks 1–2 tests.

- [ ] **Step 5: Manual browser verification (dev server)**

Run `npm run dev`, open the auth routes with a browser, and verify each line:

1. `/auth/sign-in` (light + dark): switch sits inside the card above “Welcome back”; Sign In active, Sign Up at 65% opacity; thumb left and curved; no footer link; one orange action remains.
2. Click Sign Up: thumb slides right (~200ms), heading/form crossfade in from right 8px, URL becomes `/auth/sign-up` without reload, Sign Up active, Sign Up form + Google button render.
3. Click Sign In: mirror back; form/heading enter from left; URL `/auth/sign-in`; clicking the already-active side does nothing and does not jump/scroll.
4. Open `/auth/sign-in?next=%2Fdashboard#top`, switch: URL keeps `?next=%2Fdashboard#top`; reload `/auth/sign-up` shows Sign Up active with no entrance animation; Back then Forward updates URL, active side, thumb, heading and form.
5. Rapid double-click Sign Up from Sign In: ends on Sign Up, thumb fully right, never stuck mid-track.
6. Middle-click and Cmd/Ctrl-click the inactive tab: opens the other URL in a new tab/window; current page stays put.
7. Keyboard: Tab reaches both tabs in order; Enter activates; focus ring visible; active tab has `aria-current="page"`. 44px height at 320px width, labels never wrap.
8. DevTools reduced-motion emulation: switches happen instantly with no thumb slide or panel nudge.
9. `/auth/forgot-password` (and `/auth/two-factor` if reachable): no switch, stock `AuthView` unchanged; `/auth/sign-up` still shows sign-up form on direct load.
10. Confirm the card does not remount on click (thumb animates continuously; no flash). If it does remount, stop and report before continuing.

If the card remounts: the fallback is moving mode/direction state into a client provider in `src/app/auth/layout.tsx` driven by `usePathname` + `router.push(href, { scroll: false })`, and having `AuthModeCard`/`AuthModeSwitch` read that context instead of local state + `pushState`.

- [ ] **Step 6: Commit**

```bash
git add src/components/auth-mode-card.tsx 'src/app/auth/[path]/page.tsx' src/app/globals.css
git commit -m "feat(auth): add animated sign-in and sign-up switch card"
```

---

### Task 4: Help-guide copy and capture

**Files:**
- Modify: `src/app/help/guides.en.ts`
- Modify: `src/app/help/guides.fil.ts`
- Modify: `src/app/help/guide-data.ts` (`heights.signup`)
- Replace: `public/help/en/signup.webp`
- Test: `src/app/help/guides.test.ts` (existing)

**Interfaces:**
- Consumes: Task 3’s rendered switch/copy.
- Produces: EN/FIL step 1 pointing to the top-of-card Sign Up tab, and a matching 780px-wide capture whose pixel height equals `heights.signup`.

- [ ] **Step 1: Update the English sign-in guide step 1**

In `src/app/help/guides.en.ts`, change the first step to:

```ts
{
  instruction: 'If you’re new, tap “Sign Up” at the top of the sign-in card.',
  note: 'Already have an account? Go to step 4.',
  visual: capture(
    'signup',
    'The “Sign Up” tab is at the top of the sign-in card, beside “Sign In”.',
  ),
},
```

- [ ] **Step 2: Update the Filipino sign-in guide step 1**

In `src/app/help/guides.fil.ts`, change the first step to:

```ts
{
  instruction: 'Kung wala ka pang account, pindutin ang “Sign Up” sa itaas ng sign-in card.',
  note: 'May account ka na? Dumiretso sa hakbang 4.',
  visual: capture(
    'signup',
    'Nasa itaas ng sign-in card ang “Sign Up” tab, katabi ng “Sign In”.',
  ),
},
```

- [ ] **Step 3: Replace the stale capture**

The current `public/help/en/signup.webp` is 780×232 and still shows a removed passkey button plus the old footer link. Recapture at 780px wide in dark theme on `/auth/sign-in`, focused on the top of the card so the switch, both labels, and “Welcome back” are visible; add the same orange highlight outline used by the other captures around the Sign Up side (temporary `outline: 3px solid` on that tab in the browser is fine). Save as WebP `public/help/en/signup.webp`, then set `heights.signup` in `src/app/help/guide-data.ts` to the exact new pixel height (read it with `magick identify public/help/en/signup.webp`). Do not change width (780).

- [ ] **Step 4: Verify**

Run: `npm test -- src/app/help/guides.test.ts`
Expected: PASS — both languages differ, alt text is non-empty, and the capture exists.

Run `npm run dev`, open `/help` (and the dashboard help view), switch language: the sign-in guide shows the new instruction/alt and the new capture in both languages.

- [ ] **Step 5: Commit**

```bash
git add src/app/help/guides.en.ts src/app/help/guides.fil.ts src/app/help/guide-data.ts public/help/en/signup.webp
git commit -m "docs(help): point sign-up guidance at the new auth switch"
```

---

### Task 5: Final verification and refresh

**Files:**
- No new source files; only fix findings if checks fail.

**Interfaces:**
- Consumes: all prior tasks.
- Produces: verified build, updated graph.

- [ ] **Step 1: Re-check against the craft floor before final polish**

Re-check the switch and card against `.agents/skills/impeccable/reference/craft-floor.md` in both themes at 320px and desktop widths.

- [ ] **Step 2: Run full checks**

Run:
```bash
npm run lint
npm test
npm run build
```
Expected: all pass.

- [ ] **Step 3: Run the Impeccable detector once**

Run: `.agents/skills/impeccable/scripts/impeccable detect --json --changed`
Expected: review output; fix real issues in `src/components/auth-mode-*.tsx`, `src/app/globals.css`, `src/app/auth/[path]/page.tsx` or related help files, then rerun `npm run lint && npm test`.

- [ ] **Step 4: Update the knowledge graph**

Run: `graphify update .`

- [ ] **Step 5: Commit any check fixes and graph refresh**

```bash
git status --short
# stage only files changed by this plan (including graphify-out if tracked and modified)
git add src/components/auth-mode-card.tsx src/components/auth-mode-switch.tsx src/components/auth-mode-switch.test.tsx src/lib/auth-mode.ts src/lib/auth-mode.test.ts src/app/auth/'[path]'/page.tsx src/app/globals.css src/app/help/guides.en.ts src/app/help/guides.fil.ts src/app/help/guide-data.ts public/help/en/signup.webp graphify-out
git commit -m "chore(auth): verify auth switch and refresh graph"
```

(If nothing changed in Step 3/4, skip the commit. Never stage unrelated files.)
