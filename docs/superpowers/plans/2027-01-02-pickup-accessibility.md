# Student pickup accessibility implementation plan

Keep the booking calendar visible at 200% text and keep keyboard users on
the same transaction after confirming pickup cancellation. Preserve payment
rules, appointment eligibility, shared calendars, and request cancellation.

## Reproduce and fix

1. Use a synthetic student and a future Manila pickup date in the disposable
   Playwright database. Confirm a cash request and open the booking step.
2. Check the grid against the main content edges at 320 and 768 CSS pixels
   with 200% root text. Before the fix both layouts clipped the grid. Size
   the seven columns from the booking container, reserving space for the
   border and focus outline. Allow the month caption to wrap.
3. Book the pickup and open Manage pickup. Confirm that Escape and Keep
   restore the trigger. Hold the cancellation response to exercise the
   disabled trigger. Before the fix focus fell to the document body at
   both project widths. On confirmation focus the request title link,
   which survives refresh. Check that Tab reaches Schedule pickup.

## Verification

Run the focused browser cases, then the complete Playwright suite. Run
offline Vitest and database Vitest separately. Check lint, TypeScript,
the production build and the PR checks. Keep email and checkout simulated.
Physical devices and speech input need separate manual verification.
