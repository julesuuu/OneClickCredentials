# Request Flow Frame Implementation Plan

> **For agentic workers:** Use subagent-driven-development or executing-plans. Steps use checkbox syntax.

**Goal:** Keep the three-step application flow steady and readable across phone and PC screens.

**Architecture:** Size the shared flow container independently of its active step. Separate its persistent summary and navigation from its scrollable step body.

**Tech Stack:** Next.js, React, Tailwind CSS.

**Spec:** `docs/superpowers/specs/2026-12-04-request-flow-frame-design.md`

## Global Constraints

Keep the existing desktop maximum width, payment and pickup behavior, theme, and multi-document support.

## Review Focus

Check narrow phones, long document names, desktop step changes, keyboard scrolling and short viewports.

### Task: Stabilize the flow layout

- [ ] In `src/components/dashboard/flow-step-indicator.tsx`, replace the horizontal row with three equal-width columns. Stack each circle above its centered label; retain disabled, completed and current semantics.
- [ ] In `src/app/(student)/dashboard/applications/[id]/RequestFlow.tsx`, let the reference and summary wrap separately from the right-aligned total. Give long summaries a bounded overflow treatment so they cannot crowd out the active step.
- [ ] Size the frame against the available dashboard height, accounting for its header, padding and optional profile banner. Keep the step body scrollable and reset its scroll position when the active step changes.
- [ ] At 320px and desktop widths, verify no horizontal overflow and compare frame bounds across steps. Check long content, keyboard scrolling and landscape height. Run typecheck, targeted lint and the existing tests.
