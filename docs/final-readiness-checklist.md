# OneClickCredentials final readiness checklist

Candidate: `6d6a1a7` · 28 December 2026 · Production deployment
`dpl_3x92tvYes1fLWiJGTbVCQjojW1W5` · **Step 2: system audit**

Step 1 testing is complete with open iCloud issues: Junk placement and a
bounced email change confirmation. The optional Gmail email change was untested.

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

- [x] [Thesis demo browser rehearsal and presentation checklist](thesis-demo-checklist.md):
  student and registrar flow, GCash sandbox return, local callback replays,
  rescheduling and simulated release.
- [x] [Hosted rehearsal](thesis-demo-checklist.md#hosted-rehearsal--2829-december-2026):
  automatic sandbox settlement before browser return, one paid event and
  payment notice, rescheduling, claim stub and simulated release.
- [x] [iPhone Safari retest](physical-device-test.md#hosted-retest--29-december-2026):
  tester confirmed Google sign-in, completed transaction layout and registrar
  QR lookup against a separate demo request.
- [ ] Recheck the current Android layout and visually confirm the sandbox
  return page during the next planned checkout.

See the [audit findings and database separation checklist](system-audit-follow-up.md)
before running any staging checks that write records.

- [x] Baseline for `3f5e85d00f`: 1,111 offline tests, lint, TypeScript and
  Prisma validation passed locally. The [Readiness run](https://github.com/julesuuu/OneClickCredentials/actions/runs/52299821403)
  applied 31 migrations, passed 25 disposable PostgreSQL tests and built the app.
  See the [demo decision](system-audit-follow-up.md#thesis-demo-decision--29-december-2026).
- [x] [Local cash request rehearsal](system-audit-follow-up.md#shared-testing-database-rehearsal--28-december)
  passed with three signed-in test accounts. The [preview sign-in retest](system-audit-follow-up.md#preview-sign-in-retest--28-december)
  passed after the initial `403 INVALID_ORIGIN` on the earlier build.
- [ ] Verify access boundaries, session refresh, role changes and record ownership
  using the [role and workflow checks](records-verification.md).
- [ ] Check duplicate submissions, payment callbacks, delayed settlements and
  reconciliation against the [payment rehearsal](payment-recovery-verification.md).
- [ ] Verify request transitions, cancellation, date closure, rescheduling and
  release safeguards. Check stored files and logs for unintended disclosure.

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
- [ ] Verify the deployment uses the intended database, retire old writers and
  compare review events with the exception queue before enabling live payments.
- [ ] Obtain registrar, finance and privacy approval for retention and upload disposal.
  Confirm institutional contacts and the published seven-year transaction policy.
- [ ] Verify the next scheduled backup, managed recovery coverage and agreed recovery limits using the
  [recovery runbook](database-recovery.md).
- [ ] Review error handling, alerts, logs, performance, keyboard and screen-reader
  results, mobile layouts, deployment instructions and maintenance ownership.
- [ ] Record evidence, unresolved risks, rollback owner and registrar decision
  against the [release gates](production-readiness.md#release-gates).

## 4. Feature freeze

- [ ] Limit changes to confirmed defects. Record impact, owner and retest
  evidence for each fix. Defer unrelated features and refactors.
- [ ] Recheck affected workflows on the final build before release approval.
