# Database Hosting Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Use Prisma Postgres in production and Neon for hosted testing.

**Architecture:** Validate one scoped runtime URL and its direct migration
counterpart. Use Next.js to cache the shared catalog independently of the driver.

**Tech Stack:** Next.js 16, Prisma 7, pg, PostgreSQL, Vitest.

**Spec:** [Database hosting](../specs/2027-01-01-database-hosting-design.md)

## Global Constraints

Keep the four-connection limit and five-second timeouts. Leave existing
databases and deployments unchanged. Use only disposable PostgreSQL in tests.

## Review Focus

- A preview with production secrets must fail before connecting.
- A direct URL for another database or branch must be rejected.
- Missing migration secrets must allow generation and block migrations.
- Cached catalog entries must exclude student-specific restrictions.
- Failed registrar writes must leave the cache intact.

---

### 1. Isolate application and CLI connections

- [x] In `src/lib/database-config.test.ts`, exercise target selection, TLS,
  local sockets, missing secrets and mismatched pairs. Run `npm test -- database-config`.
- [x] Implement `databaseConfig(env)` and `migrationUrl(env): string | undefined`
  in `src/lib/database-config.ts`. Wire `src/lib/prisma.ts` and `prisma.config.ts`,
  remove the Accelerate package and update the CI and `tests/database` environment.
- [x] Repeat the tests and check generation and a missing-target CLI invocation.

### 2. Share the active catalog

- [x] Test the cache scope and query in `src/lib/document-catalog.test.ts`.
  Exercise successful, denied and failed writes in the document type action tests.
- [x] Add `getActiveDocumentTypes()` in `src/lib/document-catalog.ts` for new
  requests and edit options. Call `updateTag` after each registrar mutation.
- [x] Run `npm test -- document-catalog document-types flow-data confirmation`.

### 3. Verify and document

- [x] Update `.env.example`, `README.md` and `docs/system-requirements.md`.
  Document empty, existing and data-preserving migration paths.
- [x] Run lint, type checks, offline tests, `npm run test:db` and a production
  build with isolated settings. Check the schema against the migrated cluster.

The isolated PostgreSQL 17 rehearsal applied all 37 migrations from empty
and separately upgraded from migration 31. The schema diff was empty.
In two local browser sessions, disabling and re-enabling a document in the
registrar view changed the student catalog on the next request each time.
