# Document claim stub implementation plan

**Goal:** Give students a scannable reference and registrars one release workflow.

**Architecture:** Use the existing student-scoped tracker and registrar
request dialog. Both completion actions share the request transaction.

**Tech stack:** Next.js, Prisma, PostgreSQL, React QR Code and jsQR.

**Spec:** [Document claim stub and release](../specs/2026-12-27-document-claim-stub-design.md)

## Review focus

Check stale bookings, simultaneous releases, unpaid requests, invalid QR
payloads and camera denial. Scanning must never navigate to an encoded URL.

## Tasks

- [x] In `tests/database/readiness.test.ts`, exercise early release from both
  screens and verify one notification, one email and unchanged booking date.
  Share completion in `admin/requests/actions.ts` and `admin/appointments/actions.ts`.
- [x] Add student identity to `dashboard/transactions/transaction-page.ts`
  and show a Ready-only `ClaimStub` from `transactions/page.tsx`.
- [x] Add strict reference validation and exact admin-only lookup. Place
  `ClaimScanner` beside search in `RequestsManager.tsx`. Stop tracks on close.
- [x] Run `npm test`, `npm run test:db`, TypeScript, lint and build.
  Check the narrow-screen stub, QR round trip, manual fallback and release.

## Local verification

In separate Chromium sessions, opened a Ready stub at 320 × 640 and
confirmed the text and code fit horizontally. Simulated camera denial and
found the same reference through manual search. Fed the rendered student SVG
to the scanner via a browser canvas video stream. The correct request opened,
the camera track stopped and the request remained Ready until staff clicked
Mark completed. Both records then showed Completed, the scheduled PM date was
preserved, one notice existed and the stub disappeared after refresh.
Test on a physical phone and registrar camera before the demonstration.
