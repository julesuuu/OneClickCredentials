# Account menu focus implementation plan

**Goal:** When Escape closes an account menu, return keyboard focus to the
button that opened it. See the [dashboard header review][review].

[review]: 2027-01-02-dashboard-header-accessibility.md#additional-checks-and-follow-up

**Approach:** Better Auth UI 3.4.0 cancels Radix's focus return in `UserButton`.
The existing version-checked postinstall script now lets Radix restore focus
when Escape dismisses the menu. Each button tracks its own dismissal and
resets the flag on close. Other dismissals keep the original behavior.

## Verification

- [x] Reproduce on `4fe3d3a` with a synthetic student. Both Chromium projects
  failed the focus assertion after Escape closed the dashboard account menu.
- [x] Cover the header, desktop sidebar and mobile drawer in
  `tests/e2e/dashboard-header.spec.ts`. Shift+Tab and Tab resume at the right
  button. A second Escape closes the drawer and returns focus to the sidebar
  toggle. The regression passed 10/10 runs with `--repeat-each=5`.
- [x] Run `scripts/patch-better-auth-ui.mjs` on a clean package and one patched
  by `4fe3d3a`. The ESM, CommonJS and workspace outputs matched across both
  installs and stayed identical on rerun. Only `UserButton` changed in the
  two upstream bundles.
- [x] Pass ESLint, route type generation, TypeScript, the production build,
  1,268 offline tests, 54 disposable PostgreSQL tests and 20 Playwright tests.

## Additional browser checks

At 200% text and widths of 320, 375, 768 and 1,280 CSS px, Escape restored
visible focus after Enter, Space, Arrow Down and pointer activation. Outside
clicks and Sign Out left focus off the trigger. Sign Out removed the test
session and returned the student to sign-in.

The same `UserButton` also returned focus on the sign-in, admin and public
Help pages at both browser widths. The Sign Up link still navigated correctly.
Checks used local Chromium with synthetic accounts. Physical devices and
screen readers were outside this check.
