# Performance implementation plan

**Goal:** Reduce guest downloads and repeated student reads while preserving navigation.

**Architecture:** Keep server redirects and existing freshness rules. Share reads within
React renders only. Load account tools for authenticated visitors and auth routes.

**Tech stack:** Next.js 16, React 19, Prisma, Vitest.

## Checks

- [x] Compare landing entry JavaScript with the baseline (258,015 bytes gzip,
  excluding framework bootstrap). Check guest menu and sign-in navigation.
- [x] In the student dashboard, share guard and profile reads between layout and
  pages. Share request data with metadata. Test missing requests and onboarding.
- [x] Count requests in Prisma, preserving null channels and pending cash handling.
- [x] Schedule refund and appointment notices after commit. Check that failed
  refunds schedule nothing and successful ones preserve recipient and message.
- [x] Re-encode favicon frames and compare all decoded sizes and pixels.
- [x] Run tests, lint and production build. Leave pagination and polling unchanged.
