# Auth Mode Switch — Sign In / Sign Up Segmented Control

Date: 2026-12-17
Status: Awaiting design approval
Surface mode: Operate (auth entry, students mostly on phones)

## Intent and why

On `/auth/sign-in` and `/auth/sign-up`, the way to switch modes is the
`AuthView` built-in footer: a small muted "Don't have an account? Sign Up"
(or "Already have an account? Sign In") underlined link below the form and
Google button. New students miss it, and returning students rarely need it
but still scan for it.

The switch should be the first thing in the card: two equal sides, **Sign In**
on the left and **Sign Up** on the right, with a neutral curved thumb under
the active side. Only the active side is at full strength; the inactive label
is lowered in opacity. Clicking the other side moves the thumb, swaps the
form, and updates the URL.

## Goals

- Replace the footer switch on the two credential views with a full-width
  two-option switch at the top of the auth card, above the heading and form.
- Make both modes obviously present and obviously clickable; the inactive
  label stays legible but quieter (reduced opacity, full opacity on hover/focus).
- Animate the handoff: thumb slides left/right, labels crossfade, form swaps
  with a short directional fade/slide. No animation on first page load.
- Keep `/auth/sign-in` and `/auth/sign-up` as real URLs. Deep links, refresh,
  open-in-new-tab, browser Back/Forward, and existing help links keep working.
- Preserve the existing card, fields, Google button, validation, and redirects.

## Non-goals / anti-goals

- No change to auth providers, server logic, validation, or redirect targets.
- No changes to other auth views (forgot/reset password, verify email, 2FA,
  callback, sign-out, accept invitation) — they keep the stock `AuthView` and
  its footer behavior.
- No orange on the switch. Registrar Orange stays reserved for the single
  primary form action. Active state is ink-on-paper, not brand color.
- No full-pill capsule, no square corners, no heavy shadow, no springy or
  bouncing motion, no height animation, no ghosted/disabled-looking panel.

## Constraints

- Design tokens only (`background`, `card`, `muted`, `foreground`, `border`,
  `ring`); works in light and dark themes. No raw grays.
- Flat by default: track gets a hairline ring, active thumb gets a hairline
  ring or tone step — no resting shadow beyond that.
- Controls follow the existing touch rule: each side at least 44px tall on
  phones; labels 14px medium, Geist, never wrapped.
- Curves use the radius scale (outer `rounded-xl` 14px, thumb `rounded-lg`
  10px), not `rounded-full`.
- `prefers-reduced-motion: reduce`: switch and content swap instantly, no
  translation or crossfade.
- Keep the two views at separate routes so the help guides and links stay
  valid.

## Approaches considered

**A. Segmented control at the top of the card — chosen.** Two equal halves in
one track, neutral sliding thumb, inactive label at reduced opacity, subtle
sliding handoff. Neutral active state keeps orange meaningful, and keeping
both labels always visible makes sign-up discoverable from sign-in without a
second look.

**B. Two large side-by-side promo panels.** Closer to a literal split card,
but on phones it consumes vertical space above the form, and dimming the
whole panel makes it look disabled rather than tappable. Rejected.

The model stays on the existing `AuthView` card. Only sign-in and sign-up get
a small client shell that owns the active mode and passes the custom header
and active `view` into `AuthView`; the built-in footer is hidden on those two
views. The two halves are real `<a>` links (`aria-current="page"` on the
active one); clicks are handled in place so the card does not remount, while
modified clicks (new tab, etc.) behave as plain links.

## Visual and motion spec

```
┌───────────────────────────────┐
│ ┌─────────────┬─────────────┐ │  track: muted fill, hairline ring,
│ │  Sign in    │   Sign up   │ │  4px inset, 44px tall, equal halves
│ │  (full)     │  (65% op.)  │ │  thumb: paper fill, hairline ring,
│ └─────────────┴─────────────┘ │  curved (~10px radius)
│                               │
│  Welcome back                 │  swaps per mode
│  Enter your email below...    │  existing AuthView description
│  [ form / Google button ]     │
└───────────────────────────────┘
```

- Track: `bg-muted`, `border border-border`, `rounded-xl`, `p-1`, two-column
  grid, full card width. Active thumb sits under the active half (absolute,
  `calc(50% - 4px)` wide, `translateX(0)` / `translateX(100%)`).
- Active label: `text-foreground`, opacity 100%, medium weight. Inactive
  label: opacity ~65% (verify ≥4.5:1 against `muted` in both themes); opacity
  returns to 100% on hover and when keyboard-focused. Pointer cursor.
- Focus-visible: existing neutral 3px translucent ring on each link/segment,
  not clipped by track overflow.
- Copy call: h1 under the switch becomes "Welcome back" (sign-in) and "Create
  your account" (sign-up) so it does not repeat the tab labels. Package
  description strings stay as-is. (Easy to keep the old titles if preferred.)
- Motion on user-initiated switch only:
  - Thumb: transform 200ms `cubic-bezier(0.22, 1, 0.36, 1)`.
  - Label opacity: 150ms.
  - Heading/form: opacity 0 → 1 plus 8px horizontal nudge from the direction
    of travel (sign-up enters from right, sign-in enters from left), 180ms.
    No layout shift; card height may change only after the swap.
  - Initial load and direct deep links render in final state with no entrance
    animation.
- Inactive label is not `disabled`, not `aria-hidden`, and has no tooltip;
  it announces as a navigation link.

## URL and state behavior

- `/auth/sign-in` → sign-in active, thumb left; `/auth/sign-up` → sign-up
  active, thumb right. Server-rendered initial state matches the URL.
- Clicking the inactive side updates state, pushes the other path with the
  current query string and hash preserved (History API), and moves the thumb.
  No full reload, no scroll jump.
- `popstate` (Back/Forward) reads the pathname and syncs mode; both modes
  render correctly after refresh.
- Focus stays on the chosen link after click; `aria-current="page"` moves with
  it. Builder must verify Next.js does not remount the card on `pushState`;
  if it does, fall back to local state with `replaceState`/`pushState` wiring
  that preserves the no-remount slide.

## Collateral copy

Help guides still say the Sign Up link is at the bottom of the sign-in form:

- `src/app/help/guides.en.ts`: step 1 instruction/visual ("at the top of the
  sign-in card" / "The Sign Up tab is at the top of the sign-in card").
- `src/app/help/guides.fil.ts`: matching Tagalog update ("Nasa itaas ng
  sign-in card ang “Sign Up” tab.").

## Verification

- `/auth/sign-in` and `/auth/sign-up`: switch appears at top of card, active
  side matches URL, no old footer link remains; other auth views unchanged.
- Keyboard: Tab reaches both links, Enter switches, focus ring visible,
  `aria-current` correct; links activate on Enter (not Space), as expected
  for anchor elements.
- Motion: thumb slides both directions; rapid clicking does not leave the
  thumb between sides; reduced-motion mode switches instantly.
- Refresh, direct URL, Back/Forward, new-tab click, and preserved query string.
- Light and dark themes; 320px and desktop widths; manual look at both states.
- `npm run lint`, `npm test`, `npm run build`; existing auth/help tests updated
  if copy assertions exist.

## Left to the builder

- Exact component split/file names and whether the client shell wraps
  `AuthView` or composes exported forms directly (reuse `AuthView` to keep
  Google button and descriptions).
- Whether the heading copy change ("Welcome back" / "Create your account") is
  kept or reverted to stock titles.
- Exact CSS keyframe names and reduced-motion override placement (globals vs
  component class).
- Any help-guide test snapshot updates triggered by the copy changes.
