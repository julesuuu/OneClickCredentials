# Cloudinary-only profile photos implementation plan

**Goal:** Remove the second upload path while preserving private photo access.

**Architecture:** Use the existing authenticated photo route for reads and
writes. Share the upload availability check between the profile and POST.

**Tech stack:** Next.js, TypeScript, Cloudinary, Vitest.

**Spec:** [Cloudinary-only profile photos](../specs/2027-01-01-cloudinary-only-design.md)

## Constraints and review

Use synthetic fixtures. Check old external links, disabled or stale settings,
missing credentials, invalid images, and avatar refresh after a successful save.
Keep the database, stored files and hosted configuration unchanged.

## 1. Consolidate photo handling

- [x] Test profile visibility, upload availability, validation and browser permissions
  in the profile, photo route, student controls and content security policy suites.
- [x] Use `photoUploadsEnabled(): boolean` in the profile action and photo route.
  Simplify `ProfileAvatar` and both callers. Delete the legacy route, action,
  client, unused upload components, tests and browser exceptions.
- [x] Run the focused suites with mocked storage and sessions.

## 2. Remove dependencies and verify

- [x] Remove the obsolete packages and override from `package.json` and refresh
  the lockfile. Update `.env.example`, setup instructions and audit links.
- [x] Verify the dependency tree, offline tests, lint, types, isolated production
  build and a local browser save. Confirm only the private photo route remains.

See [local verification](../../records-verification.md#profile-photos--1-january-2027).
Clean installs on both `954cff4` and this branch report the same optional
`lightningcss-linux-x64-musl` version mismatch under `npm ls --all`.
