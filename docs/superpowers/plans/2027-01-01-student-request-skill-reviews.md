# Student request reviews: implementation plan

**Goal:** Help students choose documents, understand the fee and recover from
an interrupted confirmation without losing a draft or creating a second request.

**Scope:** Follow `/dashboard/requests/new` from selection through confirmation
and recovery. Run four core reviews, one at a time. The four specialist skills
remain available [on demand](#when-to-use-the-specialist-skills).

**Tech stack:** Next.js 16, React 19, TanStack Form and Query, Prisma 7,
PostgreSQL, Vitest and Playwright.

**Spec:** [Draft-first student document requests](../specs/2026-12-22-draft-first-requests-design.md)
and [student journey](../../diagrams/student-journey.md).

## How to run the reviews

**Baseline:** `c958e86b12ddf28af004afd45f4519a1517db3dc`.
**Current:** All four reviews are complete. The three
[approved fixes](#approved-fixes-and-verification) and the Playwright suite
passed [final verification](#final-verification) on `fix/student-request-accessibility`.

- [x] 1. `web-design-guidelines` — identify potential problems in the request UI.
- [x] 2. `accessibility` — verify the student experience and prioritize findings.
- [x] 3. `playwright-best-practices` — protect the agreed behavior with browser tests.
- [x] 4. `code-review` — review changes against the spec and test evidence.

Pause after each review. For an approved fix, reproduce the issue, add a
regression check, make the smallest change and repeat the check. Keep tests
isolated from real records, live payments and outbound email. The
[release gates](../../production-readiness.md#release-gates) still apply.

## Review focus

| Scenario | Expected outcome | Review |
| --- | --- | --- |
| Enlarged text | Recovery actions stay readable at 200% text size on narrow screens. | 2, 3 |
| Accidental discard | Check whether students can recover a lost selection. A saved request must stay untouched. | 1, 3 |
| Lost confirmation response | Recovery controls are reachable; a retry uses the original submission token. | 2, 3 |
| Fee changes during review | The new total is announced and the student must choose a method again. | 2, 3 |
| Student changes | A new student never sees the previous student's draft. | 3 |
| Repeated confirmation | One request, one pending payment and one receipt attempt. | 3, 4 |

## 1. `web-design-guidelines` — document selection and payment review

- [x] Review selection, edit, discard, payment choice and recovery in source.
- [x] Run `npm test -- 'src/app/(student)/dashboard/requests/new/'`:
  **42 passed across 2 files**. Review 2 covers the browser checks.

### Source observations at `c958e86`

**`src/app/(student)/dashboard/requests/new/NewRequestForm.tsx`**

- `NewRequestForm.tsx:878` — **Discard draft** immediately clears the selection
  and navigates to Transactions.
- `NewRequestForm.tsx:574` — the recovery alert lacks the focus target used at
  line 561. The original submit button disappears.
- `NewRequestForm.tsx:714,797,831,839` — visible prices and status messages
  depend on the environment’s default locale.
- `NewRequestForm.tsx:867` — the preselection message always mentions online checkout.
- `NewRequestForm.tsx:925` — `Submitting...` and `Retrying…` use different ellipses.

**`src/app/(student)/dashboard/requests/new/PaymentChoices.tsx`**

- `PaymentChoices.tsx:61` — the filter hides QR Ph above ₱50,000 and both
  wallets above ₱100,000. Preserve its labelled group, native buttons and pressed states.

**`src/components/ui/button.tsx`**

- `button.tsx:8` — shared buttons transition all properties and default to
  single-line labels.

## 2. `accessibility` — keyboard and screen reader checks

**1 January 2027.** An isolated local render used the student layout, request
page, components and styles at `c958e86`. A synthetic session, catalog, router
and server responses allowed repeatable failures without a database or payment.

- [x] **Keyboard:** In Chromium 159, Tab, Shift+Tab, Enter and Space covered
  selection, review, edit, repricing, a lost confirmation, a failed status check
  and retry. Review and edit focused their headings. A changed fee focused the
  warning, cleared the payment choice and required a new selection. Retry reused
  the original confirmation input in all six runs.
- [x] **Automated checks:** axe-core 4.12.1 scanned `main` in nine states at
  320, 360 and 1280 CSS px, light and dark. All 54 scans returned zero A/AA
  violations through WCAG 2.2 after transitions settled. Contrast warnings
  appeared during button fades. At normal text size there was no horizontal
  overflow, and the smallest enabled target dimension was 40 px. Reduced
  motion stopped the spinner in both 360 px runs.
- [x] **Screen reader:** In a paced desktop Chromium run, Orca 51.2 speech
  logs included both totals (₱450.5 and ₱525.5), the fee warning and the
  recovery warning twice. Rapid navigation skipped some speech. These checks
  cover generated speech text; physical devices, audible playback, other screen
  readers and the deployed application remain unverified.

### Approved fixes and verification

**1 January 2027.** Reproduced all three issues before editing the form.

1. **Recovery actions.** At 320 and 360 CSS px with a 200% root font,
   **View Transactions** and **Retry confirmation** extended beyond the card.
   The actions now stack on narrow screens and grow to fit wrapped labels.
   The checks measured each label, button and focus ring against the card
   edges because page width alone missed the clipping.
2. **Recovery focus.** Focus previously fell to `body` after a lost response
   and again after **Check status** failed. The form now focuses **Check your
   request** after either failure and after a failed retry. Tab reaches
   **View Transactions**, then **Check status**. The retry sent the same
   token, document IDs, prices and payment method. In a paced Orca run, the
   speech log contained the warning once per lost response and failed status
   check. The focused heading was not spoken separately.
3. **Cash-only checkout.** The guidance now follows the same eligibility
   rules as the choices. At ₱0, ₱100,000.01 and ₱110,000 it explains that only
   cash at pickup is available. At ₱100,000 the wallets and Xendit guidance
   remain available. Confirmation still requires an explicit choice.

**Checks after the fixes:**

- The isolated Chromium fixture covered 320, 360 and 1280 CSS px in both
  themes with 100% and 200% root font sizes, plus saved edits, draft recovery
  and payment limits. All 140 axe-core scans of `main` returned zero violations
  and zero incomplete results after transitions settled. The browser checks
  used temporary fixtures. Repeatable Playwright coverage belongs to review 3.
- `npm test`: 1,268 passed, including 46 request tests. `npm run test:db`:
  54 passed on disposable PostgreSQL 17.12. ESLint, TypeScript and the production
  build passed. The local build warned about missing Google sign-in credentials.

**Separate finding:** At 768 CSS px with the sidebar open and a 200% root
font, the dashboard sidebar toggle and theme toggle overlapped in the fixture.
Verify this with the full dashboard header before changing shared navigation.

**Defer:** Decide separately whether discarding a nonempty draft needs undo.
The test cleared only session storage and issued no server call. Keep price
formatting, punctuation and shared button transitions outside the first fix.

## 3. `playwright-best-practices` — protect the student journey

- [x] Agree on the test dependency and isolated fixtures before adding
  `playwright.config.ts` and `tests/e2e/student-request.spec.ts`. Use a synthetic
  account, a local mail sink and simulated checkout responses. Verify that the
  browser tests have their own disposable database. The existing
  [database suite](../../database-tests.md) tears down its cluster after each run.
- [x] Cover select → reload → edit → review → confirm cash. Assert no official
  record before confirmation and one reference after rapid repeated input.
  Check that switching accounts clears the previous draft. Exercise discard,
  repricing and recovery according to the decisions after review 2.
- [x] For recovery, check both failures with keyboard input. At 320 and 360 px
  with 200% text, assert the full labels and focus indicators fit in the card.
  Recheck the message with a cash-only total.
- [x] Run `npx playwright test tests/e2e/student-request.spec.ts --repeat-each=2`
  on narrow and desktop projects. Use fresh data per test. Record visible outcomes
  and database counts; keep the offline `npm test` suite independent.

### Playwright setup and evidence

**1 January 2027.** Added exact `@playwright/test` 1.66.1, `npm run test:e2e`,
ignored Playwright artifacts, and narrow (360 px) and desktop (1280 px)
Chromium projects. One worker is intentional because the fee-change test
temporarily updates the shared catalog.

[`tests/e2e/server.ts`](../../../tests/e2e/server.ts) starts the real Next.js app on a
random loopback port over a separate disposable PostgreSQL cluster created by
the shared `startTestDatabase()` helper. It captures receipt subjects locally
and simulates Xendit session creation; unexpected external server fetches fail.
[`tests/e2e/fixtures.ts`](../../../tests/e2e/fixtures.ts) creates a fresh verified
student and session per test in the runner. The app still performs its normal
session, role and complete-profile checks, and browser requests outside the
test origin (other than the simulated checkout page) are blocked.

Eight tests cover restored/editable drafts, double-click cash confirmation,
account switching, draft discard preserving a saved request, changed fees,
cash-only guidance at ₱110,000, lost/failed recovery, a negative status check,
and online checkout handoff. They assert visible outcomes plus saved request,
payment, submit-token and receipt counts. The recovery test drives keyboard
focus through both failures, measures labels and focus rings inside the card
at 320 and 360 px with a 200% root font, and verifies that the retry body is
identical to the original body, including submit token, document IDs, prices,
channel and student ID.

**Checks:** `npx playwright test tests/e2e/student-request.spec.ts
--repeat-each=2` passed **32/32** (8 tests × 2 projects × 2 repeats).
`npm run lint`, TypeScript, `npm test` (**1,268 passed**) and
`npm run test:db` (**54 passed**) also passed. The browser suite runs the
Next.js development server. Live Xendit/Resend, physical devices and hosted
behavior remain unverified. Traces are retained on failure and must be treated
as private.

## 4. `code-review` — check the approved changes

- [x] Compare the scoped changes since `c958e86` with `AGENTS.md`, the linked
  spec and the approved findings. The branch starts at `c481b5d`, the merge
  of the unrelated admin icon change. Its file tree matches `c958e86`.
- [x] For code changes, run `npm run lint`, `npm test`, `npm run test:db`,
  `npm run build` and the browser tests. Record failures and skipped
  checks. Close with remaining risks, including any unverified hosted behavior.

### Standards

The review found two convention violations and four other concerns. The most
important was a leaked test database when Vitest registration failed.

1. **Cleanup after failed registration.** Moving `project.provide` outside the
   cleanup guard left PostgreSQL running when registration threw. The Vitest
   setup now stops the cluster before propagating the error.
2. **Constant naming.** The browser tests use `REQUEST_PATH` for the form route.
3. **Formatting.** The new code follows the project’s string and line length
   conventions. The recovery class list wraps across lines.
4. **Duplicated test logic.** One predicate identifies form submissions.
   Shared helpers capture the confirmation body and verify the keyboard path.
5. **Ambiguous boolean.** The interruption helper takes `before-send` or
   `after-commit` so the test states where the failure occurs.
6. **Button checks.** The tests now check the phone target minimum of 44 px
   and the visible 3 px ring specified in `DESIGN.md`. A separate measurement
   at normal text size found 44 px heights on both phone widths.

### Spec

The review found four gaps in the test setup and coverage. It found no change
to student eligibility, confirmation rules or shared navigation.

1. **Interrupted startup.** A signal during migration could leave a running
   cluster. The Playwright server now handles shutdown before provisioning,
   and the database helper registers cleanup before initialization. Forced
   migration interruption and failed Vitest registration each left a cluster
   before the fixes. Both checks left zero clusters afterward.
2. **Failed retry.** The keyboard test now interrupts a retry, rechecks heading
   focus and tab order, then submits successfully. Both retries must carry the
   original input and leave the same request, payment and single receipt.
3. **Focus visibility.** The layout check reads the rendered shadow’s opacity,
   color and spread. It requires a centered ring and measures its outer bounds
   against the card at 320 and 360 px with 200% text.
4. **Draft privacy on account switch.** A browser observer watches the form
   from the disabled initial render through account verification. A transient
   selection now fails the test even if the final form is empty.

### Final verification

**1 January 2027.** All six standards findings and four spec findings were
addressed. The most significant issues on both axes concerned the lifetime of
the disposable database. No required local check was skipped.

| Check | Result |
| --- | --- |
| ESLint, Next.js route type generation, TypeScript and `git diff --check` | Passed |
| `npm test` | 1,268 passed across 92 files |
| `npm run test:db` | 54 passed on PostgreSQL 17.12 after all 37 migrations |
| `npm run test:e2e -- --repeat-each=2` | 32 passed across both Chromium projects |
| `npm run build` | Passed with temporary auth credentials and a loopback database URL |

The browser checks used the local development server, synthetic students,
simulated checkout and local receipt capture. Physical devices, live providers
and the hosted application remain outside this review. The separate dashboard
header issue at 768 px with 200% text still needs its own investigation.

## When to use the specialist skills

Keep all four installed. Use a specialist only when its trigger applies, then
return to the current review. These are optional and carry no completion requirement.

| Skill | Trigger | First check |
| --- | --- | --- |
| `prisma-orm-setup` | A connection, migration target or test isolation problem | Check `src/lib/database-config.ts` and the [database test setup](../../database-tests.md). Keep Prisma 7. |
| `tanstack-form` | An onboarding or profile field loses its value or shows the wrong error | Reproduce in `OnboardingForm.tsx` or `ProfileForm.tsx`. The request draft uses `createReview`. |
| `tanstack-query-best-practices` | Stale saved edits, incorrect pickup dates or repeated fetches | Inspect query keys and refetch behavior in `RequestFlow.tsx` and `pickup-dates.tsx`. |
| `vercel-optimize` | A deployed route is slow or its usage cost rises | Collect authorized route metrics first. The [dashboard benchmark](../../performance-baseline.md#student-dashboard-retest) used placeholder request content. |
