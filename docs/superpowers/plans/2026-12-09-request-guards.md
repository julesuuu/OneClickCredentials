# Request Guards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prevent incomplete profiles from accessing request flows and prevent duplicate document types in active student requests.

**Architecture:** Add one shared active-document lookup to the request actions, pass blocked IDs into the new-request form, and enforce both profile and document guards on the server. Use Prisma transaction queries for the final duplicate check; no schema migration is needed.

**Tech Stack:** Next.js 16 App Router, React 19, Prisma, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-09-request-guards-design.md`

## Global Constraints

- Active requests are those with status other than `Completed`, `Rejected`, or `Cancelled`.
- Cancelling a request makes all of its documents available immediately.
- The client disables blocked document types, but `createDocumentRequest` must enforce the rule independently.
- Incomplete profiles redirect to `/dashboard/onboarding` and cannot create requests.
- Keep existing submit-token replay behavior for a retry of the same submission.

## Review Focus

- A request is cancelled while a second request submission is racing: the transaction must reflect the database state and reject or accept consistently.
- A completed or rejected request: its document types must remain available.
- Multiple active requests: different document types must remain selectable.
- Mixed active and inactive selections: only active overlaps are rejected.
- Direct server submission by an incomplete profile: it must fail before document or payment creation.

---

### Task 1: Active-document rules and tests

**Files:**
- Modify: `src/lib/request-rules.ts`
- Modify: `src/lib/request-rules.test.ts`

**Interfaces:**
- Consumes: a document/request status shape with `documentRequestId`, `documentTypeId`, and `status`.
- Produces: `isActiveRequestStatus(status: string): boolean`.

- [ ] **Step 1: Add failing tests**

In `src/lib/request-rules.test.ts`, add assertions for `isActiveRequestStatus`:
- `Pending`, `Processing`, and `Ready` return `true`.
- `Completed`, `Rejected`, and `Cancelled` return `false`.
- Unknown statuses return `true`, because only the explicitly terminal statuses should release a document.

- [ ] **Step 2: Run the test and verify it fails**

Run: `npm test -- src/lib/request-rules.test.ts`
Expected: FAIL because `isActiveRequestStatus` is not exported.

- [ ] **Step 3: Implement `isActiveRequestStatus(status: string): boolean`**

Add it to `src/lib/request-rules.ts`. Export it. Terminal statuses remain `Completed`, `Rejected`, and `Cancelled` in the existing module.

- [ ] **Step 4: Run the test and verify it passes**

Run: `npm test -- src/lib/request-rules.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/request-rules.ts src/lib/request-rules.test.ts
git commit -m "feat: add active request status rules"
```

### Task 2: Server-side profile and duplicate guards

**Files:**
- Modify: `src/app/(student)/dashboard/requests/actions.ts`
- Modify: `src/app/(student)/dashboard/requests/actions.test.ts`

**Interfaces:**
- Produces: `getBlockedDocumentTypeIds(): Promise<string[]>`.
- `createDocumentRequest` rejects incomplete profiles with `Complete your profile before requesting documents.`
- `createDocumentRequest` rejects overlaps with `A selected document already has an active request: <names>`.

- [ ] **Step 1: Add failing action tests**

Add or adjust mocks for `documentRequest.findMany` and `documentRequestItem.findMany` as needed.

Add tests proving:
- An incomplete profile rejects creation before document types or the transaction are queried.
- A selected document in an active request rejects creation.
- Documents in cancelled/completed/rejected requests do not block a new request.
- Different document types remain allowed across active requests.
- The transaction rechecks overlapping document IDs before `documentRequest.create`.

- [ ] **Step 2: Run tests and verify failures**

Run: `npm test -- src/app/(student)/dashboard/requests/actions.test.ts`
Expected: FAIL on the new guards.

- [ ] **Step 3: Implement profile and duplicate query helpers**

In `createDocumentRequest`:
1. Require an authenticated session.
2. Query `StudentProfile` and require `isProfileComplete`.
3. Validate document selections and document availability.
4. Inside `$transaction`, query active request items for the user and selected document IDs, where request status is not terminal.
5. Reject overlaps before counter or request creation.
6. Keep submit-token replay behavior only for P2002 collisions on `submitToken`.

Add `getBlockedDocumentTypeIds()` for the new-request page by querying the student's active requests and flattening their item document type IDs.

- [ ] **Step 4: Run tests and verify pass**

Run: `npm test -- src/app/(student)/dashboard/requests/actions.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/\(student\)/dashboard/requests/actions.ts src/app/\(student\)/dashboard/requests/actions.test.ts
git commit -m "feat: guard request creation"
```

### Task 3: Disable blocked document types in the new-request UI

**Files:**
- Modify: `src/app/(student)/dashboard/requests/new/page.tsx`
- Modify: `src/app/(student)/dashboard/requests/new/NewRequestForm.tsx`

**Interfaces:**
- `NewRequestFormProps` gains `blockedDocumentTypeIds: string[]`.
- Page calls `getBlockedDocumentTypeIds()` and passes it to the form.
- Blocked cards are disabled, show `Already active`, and cannot be selected.

- [ ] **Step 1: Update the form tests or add a focused component test**

Add a test that blocked IDs render disabled and reject `toggle` if invoked while blocked.

- [ ] **Step 2: Run the relevant test and verify failure**

Run: `npm test -- src/app/(student)/dashboard/requests/new`
Expected: FAIL because blocked IDs are not implemented.

- [ ] **Step 3: Implement page and form changes**

The page loads the current profile first and redirects incomplete profiles to onboarding. It calls `getBlockedDocumentTypeIds()` only after the profile is complete.

The form receives blocked IDs and:
- disables blocked document buttons;
- prevents blocked IDs from entering `selectedIds`;
- adds an `Already active` label to blocked cards;
- keeps the existing copy for available documents.

- [ ] **Step 4: Run relevant tests and verify pass**

Run: `npm test -- src/app/(student)/dashboard/requests/new`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/\(student\)/dashboard/requests/new/page.tsx src/app/\(student\)/dashboard/requests/new/NewRequestForm.tsx
git commit -m "feat: disable active document types"
```

### Task 4: Protect request pages and request-entry navigation

**Files:**
- Modify: `src/lib/auth-guards.ts`
- Modify: `src/app/(student)/dashboard/layout.tsx`
- Modify: `src/components/app-sidebar.tsx`
- Modify: `src/app/(student)/dashboard/transactions/page.tsx`
- Modify: `src/app/(student)/dashboard/requests/new/page.tsx`
- Modify: `src/app/(student)/dashboard/requests/[id]/page.tsx`

**Interfaces:**
- `requireCompleteStudentProfile()` returns `{ session, profile }` or redirects via the caller's page path.
- The layout queries profile completion and passes `canRequest` to the sidebar.
- The sidebar removes the New Request entry when `canRequest` is false.
- Request pages redirect incomplete profiles to `/dashboard/onboarding`.

- [ ] **Step 1: Add profile guard helper tests**

Add tests using the existing auth guard mock pattern, if present, for complete and incomplete profiles.

- [ ] **Step 2: Implement profile guard helpers and page redirects**

Add `requireCompleteStudentProfile` to `src/lib/auth-guards.ts` for server actions. Add page-level `redirect("/dashboard/onboarding")` checks for transactions, new request, and request detail pages.

- [ ] **Step 3: Hide request entry navigation**

Pass `canRequest` from the dashboard layout to `AppSidebar`. In the sidebar, omit the New Request item unless `canRequest` is true.

- [ ] **Step 4: Run the full test suite**

Run: `npm test`
Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/lib/auth-guards.ts src/app/\(student\)/dashboard/layout.tsx src/components/app-sidebar.tsx src/app/\(student\)/dashboard/transactions/page.tsx src/app/\(student\)/dashboard/requests/new/page.tsx src/app/\(student\)/dashboard/requests/[id]/page.tsx
git commit -m "feat: require complete student profiles"
```

### Task 5: Final verification

**Files:**
- None

- [ ] **Step 1: Run lint**

Run: `npm run lint`
Expected: no lint errors in changed files.

- [ ] **Step 2: Run tests**

Run: `npm test`
Expected: all Vitest tests pass.

- [ ] **Step 3: Run build**

Run: `npm run build`
Expected: production build succeeds, or report environment-only failures such as missing database/network configuration.

- [ ] **Step 4: Commit any remaining focused changes**

```bash
git status --short
git add -A
git diff --cached --stat
git commit -m "feat: complete request safety guards"
```

- [ ] **Step 5: Report branch and summary**

Branch: `feat/active-request-document-lock`
