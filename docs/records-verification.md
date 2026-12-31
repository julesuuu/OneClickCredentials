# Student records, registrar decisions and pickup

**27 December 2026 · `b817abc` · A1, A2 and A4 development results**

The expanded run passed 49 cases, including 40 concurrent trials. Two additional
checks passed for profile and transaction data and for payment after cancellation.
The [staging checklist](superpowers/plans/2026-12-27-system-readiness.md) remains
open for signed-in browser sessions.

## Setup

Applied the committed migrations to disposable PostgreSQL 17.12. Seeded two
students with complete profiles, two registrars and one superadmin. A temporary
Vitest harness supplied a separate session context to each caller. The app's
role checks, server actions, transactions and database constraints ran normally.
Next.js request headers, cache invalidation and outbound email were stubbed.

## Observations

| Check | Result |
| --- | --- |
| A1 · Account lists | The registrar saw the two students. The superadmin saw all five accounts. The student received a forbidden result. |
| A1 · Student records | Each student's request list contained their own requests and corresponding payments. Appointments matched those requests and notices matched the profile. Profile image URLs and student numbers matched the fixtures. All transaction pages together matched each student's request IDs. |
| A1 · Assisted submission | The student retained ownership. The request stored the registrar ID and role; one creation event recorded that registrar. |
| A2 · Duplicate confirmation | Concurrent submissions with one token returned the same request. Distinct tokens for the same document produced an overlap rejection. Each pair left one request, one item and one payment creation event. |
| A2 · Process versus reject | In 20 concurrent trials, exactly one registrar action succeeded per request. Each produced one request notice. Processing retained pending payment; rejection cancelled payment. |
| A2 · Stale data | After advancing the revision in PostgreSQL, both processing and rejection with the old revision required a refresh. The request stayed pending. |
| A4 · Cancellation | Eligible cancellation cancelled both records. A synthetic active online checkout blocked cancellation and both records stayed pending. |
| A4 · Cash versus cancellation | In 20 concurrent trials only one action succeeded per request. Cash won every trial. A separate cancellation-first check confirmed a later cash action was refused and both records remained cancelled. |
| A4 · Pickup and release | Pending cash booking succeeded on day 90. An unopened date and day 91 were refused. Rescheduling to today succeeded. Unpaid request completion was refused. After payment, both appointment and request completed. Repeating request completion left one completion notice. |
| A4 · Calendar | A past appointment accepted no-show. The date helper accepted the current day immediately before Manila midnight and excluded it immediately afterward. |

## Limits and repeatable checks

Concurrent calls used the application pool. The scheduler controlled transaction
ordering; these results cover the observed interleavings. The revision change
was a fixture update. Image checks compared stored URLs. Browser login, file
delivery, interactive edits and actual email delivery still require staging.

The temporary database and harness were removed. The following existing offline
tests passed separately (294 tests across eight files):

```sh
npm test -- account-authorization.test account-permissions.test auth-guards.test \
  request-actor.test appointment-rules.test core.test cancel.test confirmation.test
```

For regression coverage, preserve these scenarios in an opt-in suite that
controls which transaction reaches the payment lock first. Include a case
where cancellation commits while the registrar still has the unpaid record open.

## Profile photos · 1 January 2027

The app now uses only [authenticated Cloudinary](../src/app/api/profile-photo/route.ts).
Set `PROFILE_PHOTO_PROVIDER` to `cloudinary` or leave it unset. `disabled`
and unrecognized values block new uploads. Existing private photos remain
readable by their owners while uploads are paused if the credentials are valid.
The profile shows initials for external links until the student saves a new photo.

Removing the old integration does not revoke public links, delete stored files
or change hosted credentials. Review existing files, access and backup coverage
before approving any migration or deletion. Retire unused tokens separately
after reviewing earlier deployments and rollback needs.

```sh
npm test -- api/profile-photo/ dashboard/profile/actions.test student-controls.test \
  profile-photo.test content-security-policy.test auth-guards.test
```

**Local verification.** All 92 focused tests and 1,194 total offline tests passed.
The isolated production build returned 404 for both GET and POST to the removed
route, including with the retired provider configured. That setting blocked new
photo uploads with 503. At 375 × 812, an isolated browser fixture verified preview,
retry after 409 and 503, successful save and session refresh, sign-in after 401,
and the paused state. The browser sent photo bytes only to `/api/profile-photo`.
The fixture used a synthetic image, session and storage responses.

## Profile photo access review · 30 December 2026

**Hold real photos and hosted upload tests.** On `c15b286` the signed-out
`/dashboard/profile` request redirected to sign-in (307, `private, no-store`).
The deployed upload configuration listed one profile photo route, JPEG, PNG
and WebP, with a 4 MB limit. Vercel listed one UploadThing token setting
covering both Preview and Production. No hosted files were opened or changed.

### Local results

The command and findings below refer to the historical build at `c15b286`.

The focused suite passed 203 tests across eight files, including two new
cases. With synthetic sessions and mocked storage, the profile and image
queries used each student's ID. An unauthorized read stopped before either
lookup. Other checks covered revoked sessions, bans, upload ownership,
invalid images and account removal with linked uploads.

```sh
npm test -- api/uploadthing/ dashboard/profile/actions.test image-actions.test \
  profile-photo.test content-security-policy.test auth-guards.test \
  account-authorization.test auth-admin-policy.test
```

- **Delivery remains unverified.** The [upload route](https://github.com/julesuuu/OneClickCredentials/blob/c15b28685b12208ff4f374a5c1716666af2e763d/src/app/api/uploadthing/core.ts)
  inherits the provider's [default access setting](https://docs.uploadthing.com/concepts/regions-acl).
  With `public-read`, anyone with the file URL can read it. With `private`,
  storage requires signed access. The [verifier](https://github.com/julesuuu/OneClickCredentials/blob/c15b28685b12208ff4f374a5c1716666af2e763d/src/app/api/uploadthing/verify-photo.ts)
  fetches the unsigned URL, and the [avatar](https://github.com/julesuuu/OneClickCredentials/blob/c15b28685b12208ff4f374a5c1716666af2e763d/src/components/dashboard/profile-avatar.tsx)
  uses the stored URL with Next.js image optimization. A simulated 403 during
  verification produced a generic error, no upload row and a cleanup request
  for the new file. Confirm the default and existing file permissions separately.
  Changing the default alone could break verification and display.
- **Defect found: previous photo cleanup could fail silently.** In a temporary
  local test, replace an owned photo and have `deleteFiles` resolve with
  `deletedCount: 0` and either value of `success`. The [save action](https://github.com/julesuuu/OneClickCredentials/blob/c15b28685b12208ff4f374a5c1716666af2e763d/src/app/%28student%29/dashboard/profile/image-actions.ts)
  removed the old database row before calling storage, returned success for
  the new photo and emitted no warning. Zero deletions leave removal unconfirmed.

### Cloudinary implementation · local rehearsal

During the rollout, Cloudinary was the default and legacy public storage
was still available by explicit opt-in. Cloudinary
assets use authenticated delivery, but signed URLs never reach the browser,
database or Next.js image optimizer. The app authorizes and streams the current
owner's bytes with `private, no-store` headers. Server-side decoding re-encodes
a static WebP avatar up to 512 px on each side, discarding source metadata.

Existing UploadThing and Google profile images are hidden by the profile UI in
Cloudinary mode, so each student starts with initials and uploads a new photo.
No account, request or payment reset is required, and legacy objects are left
untouched. A pending upload row is recorded before transfer; the current image
changes only through a compare-and-swap transaction. Superseded Cloudinary assets
are deleted after commit, while unconfirmed cleanup retains its row and logs a
generic warning. The legacy cleanup at that time required `success` with exactly
one deletion and retained a `profileCleanup` row when removal was unconfirmed.

The focused photo suite passed 55 tests across five files. The full offline
suite passed 1,207 tests across 91 files, and the disposable PostgreSQL suite
passed 54 tests, including concurrent replacement and owner-only reads with
mocked Cloudinary storage. A read-only authenticated Cloudinary ping passed
using the locally configured URL. No hosted upload, read, deletion, migration
or credential change was performed.

Activation requires a server-only `CLOUDINARY_URL` and `CLOUDINARY_ENVIRONMENT` set to
`production`, `preview`, `development` or `local` for that deployment. Missing
or mismatched settings block uploads. Prefer
separate Cloudinary product environments and credentials per tier. The
[demo backup](database-recovery.md) covers the database only.

### Cloudinary delivery defect and retest · 31 December 2026

With the application key granted Manager on `occ-profiles`, upload a synthetic
authenticated WebP, then fetch its original using `long_url_signature: true`.
Cloudinary accepted the upload but returned HTTP 401 for the signed read.
The backup implementation used the same incompatible signature format.

Retest with the SDK's standard-length SHA-256 signature. Two synthetic files
matched the uploaded bytes on signed reads; both unsigned reads returned 401.
Deleting the first left the second readable. Cloudinary confirmed deletion of
all test objects. No hosted database was used. The signed-out production route
returned 401 at `2ccac20`.

### Hosted photo rehearsal · 31 December 2026

At `13382af`, the synthetic owner's photo survived refresh and appeared on
the dashboard. The owner received WebP with `private, no-store`; a second
student received 404. Replacement removed the old Cloudinary object and its
app URL returned 404. After sign-out the current URL returned 401.

**Display defect and retest:** At `13382af`, replacing a photo updated the
profile preview immediately, but the small sidebar avatar retained the
previous image until reload. The account menu reads the Better Auth session,
whose cookie cache outlived the profile-page refresh. PR #196 (`f68a71c`)
refetches that session without its cookie cache after a successful save.

Retest at `f68a71c` with one synthetic student: the replacement appeared in
both the profile preview and the sidebar avatar without a reload, persisted
after reloading and on the dashboard, and the previous app URL returned 404.
The tester then signed out.

### Hosted evidence still needed

Production request logs for 12:56–15:30 UTC contained 65 GETs across the
profile, upload and image routes, with no upload POST. The retained runtime
sample for 14:42–15:30 UTC had no matching photo or dashboard entries.
These samples cannot establish failed-upload log redaction or file privacy.

Check failed-upload log redaction privately using synthetic fixtures on
confirmed isolated targets. Record outcomes only.
