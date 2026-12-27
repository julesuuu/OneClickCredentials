# Student and registrar usability review

**27 December 2026 · `c164feb` · A6 local browser review**

The keyboard path from choosing a document to booking a pickup worked. The
main concern is the pickup time selector: in a fast keyboard sequence the PM
option gained focus while AM stayed selected. Test this first. No page-wide
horizontal overflow appeared in 48 page and viewport combinations.

**Remediation follow-up:** The pickup picker now uses native radios. The
[keyboard retest](superpowers/plans/2026-12-27-pickup-and-email.md#verification-results)
passed in Chromium and Firefox. The findings below describe the original audit.
Physical keyboard and screen reader checks remain open.

## Claim stub and mobile follow-up (27 December 2026)

On `5947fd5`, Chromium loaded five student routes (dashboard, profile,
new request, request detail and transactions) and six registrar routes
(dashboard, requests, payments, appointments, accounts and documents).
Tested 320 × 700 in light mode and 390 × 700 in dark mode against a local
production build with synthetic records. All 22 samples fit the viewport
and returned zero violations in the default agent-browser axe 4.12.1 scan.
The three scheduled pickup actions measured 256 × 44 and 326 × 44 px
respectively. The claim stub passed after the opening animation settled.
The unavailable-camera message was readable in the 320 px scanner dialog.

Additional manual and best-practice checks found three issues:

- Closing Reschedule pickup left focus on the page body. The next Tab
  reached the skip link. Use a persistent dialog trigger so Escape and
  Cancel return to Reschedule pickup, then Tab to Cancel pickup appointment.
- Open booking and Open request measured 18 and 20 px tall. Give both
  links a 44 px minimum height on narrow screens.
- With zero appointments, the registrar heading skipped from h1 to h3.
  Use h2 for “No appointments yet”.

Retested the follow-up build at 320 px. Escape and Cancel both restored
focus, and Tab after Escape reached the pickup cancellation button.
Both registrar links measured 44 px tall. The empty appointments view passed
all 15 applicable axe best-practice rules. Searching for a missing student
exposed the loading status and then “No matching records” without overflow.

These samples exclude real touch input, the software keyboard, physical
camera scanning, voice control and screen reader announcements. The
following sections describe the earlier review.

## Scope

Chromium, local production build, synthetic verified student and registrar
accounts signed in through Better Auth, isolated PostgreSQL. Scanned each
route with axe-core 4.14.1 using WCAG A/AA tags through 2.2 and best practices.
The four configurations were 320, 375 and 1280 CSS pixels wide in light mode
and 375 in dark mode, all 812 pixels high. Both 375 runs requested reduced
motion. Mobile widths were emulated. No physical phone or screen reader was used.

| Area | Routes |
| --- | --- |
| Public | `/`, `/auth/sign-in`, `/help` |
| Student | `/dashboard`, `/dashboard/requests/new`, `/dashboard/transactions`, `/dashboard/requests/[id]`, `/dashboard/profile` |
| Registrar | `/admin`, `/admin/requests`, `/admin/payments`, `/admin/appointments` |

All 48 loads reached their intended route and had one main landmark. No
indefinitely repeating document animation was observed in the reduced-motion
samples. The registrar request queue also fit 375 px when the root font size
was doubled. These checks do not cover every dialog, gesture or zoom setting.

## Findings

### P1 — Verify that focus and selected pickup time agree

At 375 px, select a date, Tab to AM, press Right Arrow, Tab to confirmation
and press Enter. One rapid run persisted AM despite the arrow input. On a
second fixture, focusing AM then pressing Right Arrow left focus on PM with
`aria-checked="false"` while AM was checked. In another run the arrow worked
normally. Space on PM explicitly selected it; two PM bookings persisted as PM.
The database matched the checked value. A timing-sensitive interaction or
automation effect remains possible.

`src/components/appointments/pickup-slot-picker.tsx:21–38` uses the shared
Radix radio group. Reproduce with physical keys and realistic key holds in
Chromium and Firefox. Check the ARIA radio-group keyboard pattern. Assert
focus, checked state, displayed summary and stored slot together before
changing shared controls. Include the chosen date and time in confirmation.

### P2 — Keep focus near the booking result

After the form changed to “Appointment booked”, focus was on `body` in
two observations. `AppointmentStep.tsx:102–117` replaces the form and emits
a toast. Verify announcement with assistive technology. Move focus to the
result heading if needed so Tab reaches “Manage pickup” predictably. Retest
against WCAG 2.4.3 and 4.1.3.

### P2 — Check visible date labels with speech input

The calendar produced 35 `label-content-name-mismatch` flags per scan.
For example, visible “29” was named “Tuesday, December 29th, 2026, selected”.
The date is meaningful, but the ordinal differs from the printed number.
Check voice activation against WCAG 2.5.3 before changing labels. Preserve
month, year and selection information.

### P3 — Correct the empty appointments heading

`src/app/(admin)/admin/appointments/AppointmentsManager.tsx:71` renders
“No appointments yet” as an `h3` following the page `h1`. Use the next
logical heading level and recheck the empty and populated views.

## What worked and what needs manual review

- At 375 px, Tab reached the skip link. Enter moved focus to `main`. Space
  selected an eligible document; an already requested type was disabled.
  Continuing focused the payment heading. Cash selection exposed its pressed
  state. Confirming moved focus into pickup. Calendar arrows changed the date.
- Escape restored focus to the student sidebar toggle and notification bell.
  In the desktop registrar queue, Enter opened the request by reference.
  An empty rejection reason disabled confirmation. Escape returned to Reject,
  then to the original reference button. No rejection was submitted.
- A simulated tap opened registrar navigation and another opened Requests.
  The drawer closed and the sampled reference button measured 94 × 44 px.
- Axe returned no violations in 32 scans. In addition to the findings above,
  it flagged the avatar initials on Dashboard and Edit profile. The initials
  are decorative and hidden from assistive technology; the button names the
  action and student (`profile-avatar.tsx:121–140`). Treat as a manual check.
  Contrast analysis was incomplete in eight student scans. Review contrast
  manually, especially the calendar. This is not a WCAG conformance claim.
- The landing design scan flagged three uneven wraps, nested panels and frequent
  Geist use. Geist matches the design guide. The layout flags caused no measured
  page overflow; prioritize task completion over changing the visual style.

## Review score

Judgment on sampled views only: **15/20, good**. Accessibility 2/4 (pickup
interaction), performance 3/4 ([mobile long tasks](performance-baseline.md)),
theming 3/4 (both themes rendered, contrast checks remain), responsive layout
4/4 for sampled layouts and navigation, implementation consistency 3/4
(shared controls and clear workflow states, one heading skip). Four issues:
one P1, two P2 and one P3. No observed P0 task blocker.
