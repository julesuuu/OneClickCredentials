# Landing page implementation plan

**Goal:** Make the request journey and cost visible before login.

**Architecture:** The server-rendered home page owns section order and palette.
Keep the shared header opt-in and the existing client-side tracker animation.

**Tech Stack:** Next.js, Tailwind, CSS modules, Vitest.

**Spec:** [Landing page](../specs/2026-12-20-landing-theme-design.md)

## Global constraints

Keep all six fees, section links, authentication routes and support links.
No new runtime dependencies or changes to signed-in pages.

## Review focus

Check long names at 320px, sticky header offsets, dark mode, reduced motion
and keyboard access to navigation and FAQs.

## Tasks

- [x] Test `DocumentsSection` in `src/components/landing/documents-section.test.tsx`:
  six links, correct fees and both `#documents` and `#pricing` targets.
  Run `npx vitest run src/components/landing` before and after consolidating
  the two lists in `documents-section.tsx` and removing `PricingSection`.
- [x] Update `src/app/page.tsx`, `src/components/public-header.tsx` and
  `src/components/landing/hero-section.tsx`. Use a landing-only navigation
  option and `tracker.module.css` for the folder. Check the four stages and
  unchanged action URLs with browser snapshots.
- [x] Connect the four steps, simplify features and align FAQ and footer.
  Check anchors, focus, motion and overflow at 320, 390, 768 and 1440px
  in both themes. Run lint, tests, build and `graphify update .`.
