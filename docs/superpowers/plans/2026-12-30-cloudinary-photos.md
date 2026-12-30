# Cloudinary Profile Photos Implementation Plan

**Goal:** Enable owner-only Cloudinary photo uploads and delivery behind an explicit switch.

**Architecture:** Next.js route handlers authenticate students and validate files;
Prisma records durable references. Cloudinary handles authenticated assets only.

**Tech Stack:** Next.js, Sharp, Prisma, Cloudinary Node SDK, Vitest.

**Spec:** [Authenticated profile photos](../specs/2026-12-30-cloudinary-photos-design.md)

## Global constraints

No hosted writes, credential changes or automatic migration. Use synthetic fixtures.

## Review focus

Reject unauthenticated reads, stale updates, oversized images and incorrect
provider responses. Keep cleanup failures visible without exposing identifiers.

## Tasks

- Exercise `src/app/api/profile-photo/route.ts` with mocked storage and sessions.
- Add server-side image preparation, authenticated storage and owner-scoped reads.
- Connect the existing avatar and gate the old upload and save paths together.
- Test failed and successful cleanup, including zero deletions.
- Extend the private snapshot reader, exercise mixed archives and document
  activation, migration, restoration and rollback before any hosted change.
- Run offline tests, type checks, lint and a build with local placeholders.
