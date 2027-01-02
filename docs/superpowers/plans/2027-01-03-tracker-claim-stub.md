# Request tracking and claim stubs

1. Audit tracker and stub copy against release, payment review, cancellation
   and walk-in rules. Leave eligibility and QR contents unchanged.
2. Reproduce keyboard loss, reflow and printing with synthetic students.
   Before changes, delayed cancellation lost focus on both routes. At 320 px
   and 200% root text the stub overflowed by 32 px and the value column
   collapsed. A4 printing included other requests. Progress labels broke
   across lines at 320 px even at normal text size.
3. Add Playwright regressions for payment review, rejection guidance, narrow
   layouts, print isolation and cancellation. Check the printed QR against
   the selected request. Keep test data and external providers isolated.
4. Review the diff against project conventions and these requirements.
   Run offline, database and browser suites separately, then verify lint,
   types, production build, CI and preview.
