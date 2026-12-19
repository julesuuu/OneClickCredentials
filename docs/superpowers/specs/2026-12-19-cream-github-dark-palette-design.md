# GitHub-Inspired Dark Palette

## Intent

Make dark mode easier on the eyes with a GitHub-inspired charcoal palette while
retaining the existing near-white light theme. Preserve the existing Registrar
Orange as the single brand signal and retain semantic status colors.

## Scope

- Update shared theme tokens so pages, cards, popovers, inputs, borders, and
  sidebars change consistently across the application.
- Light mode retains its existing near-white canvas, white surfaces, and ink
  text.
- Dark mode uses a deep charcoal canvas, slightly lighter surfaces, quiet
  borders, near-white text, and muted gray secondary text. Avoid pure black and
  stark white.
- Keep orange action colors, status colors, typography, and layout unchanged.
- Update `DESIGN.md` to document the new palette.

## Approaches

1. **Change the shared theme tokens (recommended):** all token-based UI updates
   consistently, without page-by-page overrides.
2. Add local color classes to selected pages: rejected because it would leave
   other app routes inconsistent and increase maintenance.

## Constraints and calls

- Use the existing CSS variable and Tailwind token system in
  `src/app/globals.css`; change only dark-mode neutral tokens.
- Use GitHub dark mode as inspiration, not as a literal brand reproduction:
  charcoal layers and low-contrast borders, while preserving readable text and
  the product's orange accent.
- Transactional email colors are intentionally separate and remain unchanged.

## Success criteria

- Light and dark themes retain legible text and distinct page/surface layers.
- Existing UI using shared theme tokens picks up the palette without component
  rewrites.
- Tests and lint pass.
