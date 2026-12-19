# Registrar stamp implementation plan

**Goal:** Show the sample transcript reaching pickup in one short sequence.

**Design (Persuade):** The selected tracker animation explains the request
stages above the fold on desktop. Scroll-linked paper layers would require more
compositing; a line through How It Works would appear farther down the page.
Keep the finished orange progress marks and ink stamp legible on every device.

**Architecture:** Server-render the sample. A small client wrapper starts
scoped CSS motion on first visibility. No dashboard changes or new dependencies.

## Review focus

Check reduced motion, constrained hardware, unavailable browser hints,
scrolling away mid-animation and narrow layouts.

## Hero tracker

- [x] Test the hardware and data-saving policy with Vitest in `src/components/landing/tracker-motion.test.ts`.
- [x] Implement `canAnimateTracker` and a one-shot observer in `src/components/landing/tracker-motion.tsx`.
- [x] In `src/components/landing/hero-section.tsx` and `tracker.module.css`, stagger
  the first two checks, accent Ready and stamp the pickup label. Leave Completed empty.
- [x] Verify the static and animated views, offscreen behavior and responsive fit
  in Chromium. Run tests and lint.
