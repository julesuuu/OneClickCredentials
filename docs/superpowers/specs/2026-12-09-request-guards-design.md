# Request Guards Design

## Intent

Prevent incomplete student profiles and duplicate document selections from creating invalid or repeated credential requests.

## Goals

- Require a complete student profile before any request-specific page or action is available.
- Prevent a student from selecting or submitting a document that already belongs to one of their active requests.
- Treat cancellation as immediate release of every document in that cancelled request.
- Enforce the duplicate rule both in the UI and at the server boundary.

## Non-goals

- Limit a student to only one active request.
- Block different documents when another document request is active.
- Add per-document quantity or persistent request locks.
- Reopen verification, receipt upload, or enrollment-document features.

## Active Request Definition

A request is active unless its `DocumentRequest.status` is `Completed`, `Rejected`, or `Cancelled`. Its payment or appointment state does not independently change this definition.

## Profile Guard

A profile is usable only when `StudentProfile.isProfileComplete === true`.

- The student dashboard layout hides request-entry navigation for incomplete profiles and leaves onboarding accessible.
- `/dashboard/requests/new`, `/dashboard/transactions`, and direct request-detail pages redirect incomplete profiles to `/dashboard/onboarding`.
- Request server actions independently verify a complete profile so direct submissions cannot bypass page redirects.

## Duplicate Document Rule

A student may have multiple active requests, but one document type may not appear in more than one active request for that student.

- The new-request page receives the IDs of active document types already in the student's requests and disables them.
- The form explains that cancelled, completed, or rejected requests release their documents.
- `createDocumentRequest` rechecks active document ownership inside its database transaction before creating the request.
- If a stale UI submission includes an active document, it rejects with: `A selected document already has an active request: <names>`.
- The submit token remains responsible only for retry/double-submit deduplication.

## Approaches

The selected approach uses existing Prisma relations and request status strings, without a new lock table or schema migration.

## Constraints

- Use strict TypeScript and existing Next.js server actions.
- Keep status names and terminal-status behavior consistent with `src/lib/request-rules.ts`.
- Do not rely on client-side disabling as the only protection.
