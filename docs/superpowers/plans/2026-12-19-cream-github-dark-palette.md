# GitHub-Inspired Dark Palette Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Retain the existing near-white light theme and apply a softer GitHub-inspired charcoal dark theme while retaining OneClickCredentials orange and semantic status colors.

**Architecture:** Update the shared CSS custom properties in `src/app/globals.css`, allowing existing token-based components to inherit the palette. Update `DESIGN.md` so the documented neutral grounds match the implementation.

**Tech Stack:** Next.js, Tailwind CSS, CSS custom properties, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-19-cream-github-dark-palette-design.md`

## Global Constraints

- Light mode retains its existing near-white canvas with white surfaces and ink text.
- Dark mode uses a deep charcoal canvas, slightly lighter surfaces, quiet borders, near-white text, and muted gray secondary text. Avoid pure black and stark white.
- Keep orange action colors, status colors, typography, and layout unchanged.
- Transactional email colors are intentionally separate and remain unchanged.

## Review Focus

- Theme token coverage: page, card, popover, sidebar, border, input, muted and accent surfaces — verify shared tokens give these distinct, coordinated values in both modes.
- Dark mode contrast — confirm near-white primary text and muted secondary text remain distinguishable against charcoal surfaces.
- Semantic colors — confirm orange and status tokens are unchanged.
- Non-theme content — confirm transactional email palette is unchanged.
- Existing styles explicitly using literal neutral colors may not inherit tokens — inspect for high-impact exceptions before finishing.

---

### Task 1: Update global palette tokens and design-system documentation

**Files:**
- Modify: `src/app/globals.css`
- Modify: `DESIGN.md`
- Test: existing CSS/theme-related tests if present; otherwise run project lint and unit tests.

**Interfaces:**
- Consumes: existing `:root` and `.dark` custom property contract referenced by Tailwind utilities.
- Produces: updated theme values consumed by existing UI; no component API changes.

- [x] **Step 1: Inspect existing test coverage** for global CSS palette assertions; no dedicated theme-token test was present.
- [x] **Step 2: Keep the existing light theme neutral tokens** unchanged.
- [x] **Step 3: Update dark theme neutral tokens** to GitHub-inspired charcoal: canvas `#0d1117`, card/popover/sidebar surfaces `#161b22`, quiet surfaces `#21262d`, near-white foregrounds, muted gray secondary text, and restrained borders around `#30363d`. Keep the existing orange and semantic status/tone values unchanged.
- [x] **Step 4: Update `DESIGN.md` neutral palette description** to document the existing near-white light grounds and new charcoal dark grounds; preserve email exception and signal/status rules.
- [x] **Step 5: Verify** with `npm run lint` and `npm test`; inspect the diff to confirm only neutral token values and their documentation changed. Lint passed; 54 test files and 717 tests passed.
