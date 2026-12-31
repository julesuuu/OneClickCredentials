# OneClickCredentials final readiness checklist

Candidate: `088ff6e` · 31 December 2026 · **Supervised demo ready.
Live use on hold.**

The [final audit](production-readiness.md#31-december-2026-final-audit)
records both successful registrar retests and the remaining release gates.
Use the [supervised walkthrough](thesis-demo-checklist.md) with synthetic
records. Keep changes focused on confirmed defects.

The December 28 mail tests found iCloud Junk placement and one bounced
change confirmation. Account email changes are now disabled. Do not repeat
the historical change-email tests on this build.

Use this checklist to track the remaining work. The [production readiness
decision](production-readiness.md) sets the release criteria. Record the date,
build and tester for each retest. Keep addresses, codes, links with tokens,
student records and provider identifiers for individual messages private.

## 1. Final email testing

### Verified on 28 December

- [x] Vercel reports the production deployment ready. It includes PR #160.
- [x] Resend verified all four DNS records for `notify.oneclickapp.online`.
- [x] Two direct sender tests reached the support inbox. Both specified
  `support@oneclickapp.online` as Reply-To. These preceded the application rollout.
- [x] `npm test` with the email, authentication policy, payment and request
  test filters passed 231 tests across 10 files. `npm run email:preview` generated
  eight previews. These checks use no external student mailbox.

### Live mailbox checks

Use two tester-controlled addresses and synthetic data. Use separate student
and registrar sessions. Follow [the physical-device procedure](physical-device-test.md)
for the request. Use an approved test record and cash simulation or verified
Xendit Test Mode. Stop if a real payment, document release or real student record
is involved. Do not repeat a rejected send or bypass a suppression.

| Check | Gmail | iCloud |
| --- | --- | --- |
| Register, receive the verification OTP and complete verification | OTPs delivered 05:25:28, 05:26:42 | OTP delivered 05:05:25 |
| Sign in with email 2FA and confirm the code works | Delivered 05:29:39, 05:31:01 | Code delivered 05:13:42 |
| Confirm a change to another controlled email address, if available | No send observed | Bounced 05:14:03 at second address |
| Password reset link opens the correct site | Delivered 05:30:12 | Delivered 05:12:20; link check unconfirmed |
| Request receipt and booking confirmation | Receipts delivered 05:28:05, 05:28:50; bookings 05:28:08, 05:28:54 | Receipts delivered 05:09:03, 05:10:24, 05:10:56; bookings 05:09:06, 05:10:59 |
| Processing and Ready notices match the request and pickup details | Delivered 05:32:28 and 05:32:31 | Delivered 05:11:28 and 05:11:39 |
| Payment receipt and a single completion notice | Delivered 05:32:35 and 05:32:37; one completion | Delivered 05:11:44 and 05:11:48; one completion |

**Gmail, 28 December, UTC:** Resend recorded 14 deliveries across two addresses
and zero bounces. Five messages used `auth` and nine used `updates`, including
a request rejection notice at 05:32:25. The tester confirmed that all 14
messages reached the Inbox and that Gmail's Show original reported PASS for
SPF, DKIM and DMARC on the inspected message.

**28 December, UTC:** The tester completed the iCloud run. Resend recorded
13 deliveries to the first address, including a request rejection notice at
05:11:57. All ten request notices used `updates` and all four authentication
messages used `auth` on the new subdomain. The email change confirmation to
the second address bounced with `554 5.7.1 [HM08]` (`Transient / ContentRejected`).
The specific policy trigger is unknown. The tester confirmed that all 13
delivered messages landed in Junk (0 in Inbox). Both authentication and
request updates were affected. Do not retry the rejected message during the
Gmail run.

Complete one full request cycle first, preferably on iCloud given the
[previous rejections](physical-device-test.md#icloud-delivery-tests--2026-12-28-utc).
Mark any untested combinations explicitly. Confirm that only the verified
account address receives notices, even if a different profile address is stored.

For each message, record UTC time, Resend event, actual folder (Inbox, Junk
or missing) and whether the action worked. Verify `auth@notify.oneclickapp.online`
for authentication and `updates@notify.oneclickapp.online` for request notices.
Check Gmail's **Show original** for SPF, DKIM and DMARC. Verify that Apple
request notices give Transactions instructions and Gmail buttons open the right
record. An accepted message alone does not establish inbox placement.

## 2. Final system audit

- [x] Verify `088ff6e` locally: 1,207 offline tests, 54 PostgreSQL tests,
  37 clean migrations, lint, types, production build and dependency audits.
- [x] [Measure the production build](performance-baseline.md#31-december-2026-final-measurements)
  with 500 and 50,000 synthetic requests and matching pickups.
- [x] [Retest the student dashboard locally](performance-baseline.md#student-dashboard-retest):
  first load, optional installation, notification and photo controls in both themes.
- [ ] Repeat the [phone and voice checks](physical-device-test.md#student-dashboard-retest)
  on the revised deployment.
- [ ] Repeat the registrar dashboard, queue and concurrent student reads
  on isolated staging. Investigate p95 above 500 ms before scaling up.
- [x] [Thesis demo browser rehearsal and presentation checklist](thesis-demo-checklist.md):
  student and registrar flow, GCash sandbox return, local callback replays,
  rescheduling and simulated release.
- [x] [Hosted rehearsal](thesis-demo-checklist.md#hosted-rehearsal--2829-december-2026):
  automatic sandbox settlement before browser return, one paid event and
  payment notice, rescheduling, claim stub and simulated release.
- [x] [iPhone Safari retest](physical-device-test.md#hosted-retest--29-december-2026):
  tester confirmed Google sign-in, completed transaction layout and registrar
  QR lookup against a separate demo request.
- [x] [Rehearse the Android cash pickup workflow](physical-device-test.md#android-retest--30-december-2026--0122fbe)
  on `0122fbe` through QR lookup and simulated release.
- [ ] Retest the Chrome desktop-mode switch during Google sign-in on Android.
- [x] Visually confirm the [Android GCash return page](payment-recovery-verification.md#android-gcash-rehearsal--30-december-2026)
  on `d565745` and complete the simulated pickup without collecting cash.

See the [audit findings and database separation checklist](system-audit-follow-up.md)
before running any staging checks that write records.

- [x] Baseline for `3f5e85d00f`: 1,111 offline tests, lint, TypeScript and
  Prisma validation passed locally. The [Readiness run](https://github.com/julesuuu/OneClickCredentials/actions/runs/52299821403)
  applied 31 migrations, passed 25 disposable PostgreSQL tests and built the app.
  See the [demo decision](system-audit-follow-up.md#thesis-demo-decision--29-december-2026).
- [x] [Local cash request rehearsal](system-audit-follow-up.md#shared-testing-database-rehearsal--28-december)
  passed with three signed-in test accounts. The [preview sign-in retest](system-audit-follow-up.md#preview-sign-in-retest--28-december)
  passed after the initial `403 INVALID_ORIGIN` on the earlier build.
- [x] Rehearse ownership, staff routes and demotion with five independent local
  browser sessions. Verify sign-out and zero remaining test sessions.
- [ ] Repeat the [role and workflow checks](records-verification.md) in isolated
  staging, including session expiry, role refresh and file delivery.
- [x] Verify locally in PostgreSQL that competing Pending decisions commit
  once and stale release cannot complete a changed or newly booked pickup.
- [x] Repeat both cases in separate browser sessions on the corrected local
  build. Confirm one decision and notice, then verify fresh review and release.
- [ ] Verify the deployed revision includes both fixes and smoke-test it with
  synthetic records after confirming the database and service destinations.
  Hosted smoke test passed on `f68a71c` (31 December); database and service
  destination confirmation remains open.
- [ ] Check duplicate submissions, payment callbacks, delayed settlements and
  reconciliation against the [payment rehearsal](payment-recovery-verification.md).
  Hosted duplicate-return and single-settlement checks passed on `f68a71c`
  (31 December); delayed settlement is covered locally, and live
  reconciliation remains open.
- [x] Rehearse local cash cancellation, paid date closure, rebooking, QR
  continuity, AM/PM totals and fresh release through Appointments.
- [x] [Check profile photo ownership and storage denial locally](records-verification.md#profile-photo-access-review--30-december-2026)
  with synthetic fixtures and review the deployed upload configuration.
- [x] Resolve silent cleanup locally: Cloudinary cleanup retains a reconciliation
  record and logs a generic warning when deletion is unconfirmed.
- [ ] [Review legacy photo access, backups and credentials](records-verification.md#profile-photos--1-january-2027)
  before retiring stored files or tokens.
- [x] [Verify hosted Cloudinary delivery, replacement and sign-out](records-verification.md#hosted-photo-rehearsal--31-december-2026)
  with two synthetic students.
- [x] Retest the small avatar after replacement: both avatars updated without
  a reload on `f68a71c` (see the
  [hosted photo rehearsal](records-verification.md#hosted-photo-rehearsal--31-december-2026)).
- [x] [Simulate upload failures locally](production-readiness.md#student-ui-follow-up--31-december-2026)
  and verify application log and response redaction.
- [ ] Check hosted failure logs for failed-upload redaction.

## 3. Production readiness

- [x] Separate new preview and local database settings from the thesis demo.
  See [configuration evidence](system-audit-follow-up.md).
- [ ] Review older preview access, production migration target, secrets,
  payment callbacks, outbound mail and upload access before live use.
- [x] [Restore synthetic testing data locally](database-recovery.md#shared-testing-database-rehearsal--28-december-2026)
  and check separately archived sample file contents.
- [x] Earlier demo restore: 544 rows and one referenced file verified.
- [x] [Restore the encrypted database and files](database-recovery.md#encrypted-demo-restore--30-december-2026)
  using the exported recovery key. Record run ID, checksums, totals, recovery time and cleanup.
- [x] Confirm all 37 completed migrations on the Neon demo backup source through
  `20261230040000_effective_actor` and match checksums to the repository.
- [x] Compare the restored demo's review events and exception queue. The one
  unknown checkout matched a synthetic fixture.
- [ ] Match the masked runtime connection to the intended database. The
  deployment's migration fallback points to Prisma. Verify a direct target,
  retire old writers and repeat reconciliation on the active database.
- [ ] Obtain registrar, finance and privacy approval for retention and upload disposal.
  Confirm institutional contacts and the published seven-year transaction policy.
- [ ] Verify the next scheduled backup, managed recovery coverage and agreed recovery limits using the
  [recovery runbook](database-recovery.md).
- [ ] Review error handling, alerts, logs, performance, keyboard and screen-reader
  results, mobile layouts, deployment instructions and maintenance ownership.
- [x] Retest the rejection reason locally. At 360 and 375 px, axe measured the
  isolated 14 px alert description with the app stylesheet at 6.16:1 in light
  mode (previously 4.31:1) and 6.76:1 in dark mode. Minimum: 4.5:1.
- [x] Recheck [GHSA-p9q2-3w37-w9wr](https://github.com/advisories/GHSA-p9q2-3w37-w9wr)
  after updating both development-only `minimatch` 11 copies to 11.0.31.
  `npm audit` and `npm audit --omit=dev` reported zero vulnerabilities locally.
- [ ] Record evidence, unresolved risks, rollback owner and registrar decision
  against the [release gates](production-readiness.md#release-gates).

## 4. Feature freeze

- [ ] Limit changes to confirmed defects. Record impact, owner and retest
  evidence for each fix. Defer unrelated features and refactors.
- [ ] Recheck affected workflows on the final build before release approval.
