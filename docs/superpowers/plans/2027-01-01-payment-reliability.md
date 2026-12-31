# Payment reliability implementation plan

**Goal:** Reproduce and fix unsafe retries and lost payment evidence.

**Architecture:** Exercise the existing checkout state transitions through
the provider, student and registrar entry points with in-memory fixtures.

**Tech stack:** Next.js, TypeScript, Vitest, React server rendering.

**Spec:** [Payment reliability audit](../specs/2027-01-01-payment-reliability-design.md)

## Constraints and review

Use synthetic records only. Preserve the session as the durable key, the
existing lock order and the 60-second registrar recovery rule. Check late
identities, stale browser tabs, competing launches, canceled sessions and
outages. Keep real provider and database checks separate.

## 1. Reconcile provider results

- [x] Test out-of-order callbacks, late payment IDs, mismatches, expiry,
  duplicate notifications and timeouts in `src/lib/checkout-attempts.test.ts`.
- [x] Reproduce failures, then correct `applySession` and `checkCheckout`
  in `src/lib/checkout-attempts.ts`. Verify one paid transition and a hold
  when another payment owns the ID.

## 2. Protect the student's checkout

- [x] Test stale resume and end actions in the student payment and request
  suites. Include a launch racing an abandoned reservation.
- [x] Bind the actions to the attempt shown in `PaymentStep.tsx`. Verify a
  stale action cannot create a checkout or cancel a replacement.

## 3. Verify recovery and communication

- [x] Test the webhook, return page, failure notices and registrar guards.
  Check retryable responses and logs with synthetic provider errors.
- [x] Fix confirmed guidance and logging issues. Run `npm test`, `npm run lint`,
  TypeScript and an isolated build. Record results and outstanding provider
  checks in `docs/payment-recovery-verification.md`.

All 1,229 offline tests, lint, TypeScript and an isolated production build
passed on 1 January 2027. Real wallet declines, delayed settlement and the
PostgreSQL suite still need isolated provider and database targets.
