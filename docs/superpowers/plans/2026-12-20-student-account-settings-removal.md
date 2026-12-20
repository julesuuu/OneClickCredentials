# Student Account Settings Removal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Students lose the generic `/account/*` area entirely (logout-only avatar menus, redirects to their workspace pages, no self-deletion), gain a working sign-in email change on `/dashboard/security`, and have `user.name` auto-synced from their profile `fullName`.

**Architecture:** Block and redirect at the boundaries (auth policy hook for deletion, `/account/[path]` page for student routes, `UserButton` props for menus), relocate email change into the existing student security page (library card + newly enabled server endpoint + confirm-link email), and make the profile the single writer of the student name (sync on onboarding/profile save plus a one-time backfill script). Staff `/account/*` is untouched.

**Tech Stack:** Next.js 16 App Router, TypeScript, Better Auth 1.5.6 + `@daveyplate/better-auth-ui` 3.4.0, Prisma/PostgreSQL, Resend, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-20-student-account-settings-removal-design.md`

## Global Constraints

- Staff `/account/settings` + `/account/security`, shell, and nav sections (`src/lib/account-shell.ts`) are unchanged.
- `contactEmail` semantics unchanged: notifications prefer it (`resolveRecipientEmail`); profile email ≠ sign-in email, labelled accordingly.
- Signup email verification uses OTP codes (`overrideDefaultEmailVerification`); enabling link-based `sendVerificationEmail` must not break that flow.
- `fullName` (first+middle+last) remains the student-record truth; `user.name` only mirrors it.
- Tests run offline (`npm test`, no database). UI flows verified manually via dev server per repo practice.
- Commits: conventional messages, one task per commit.

## Review Focus

- Student pastes `/account/security` directly, or arrives with a stale cookie-cache role (including a superadmin-impersonated student): expect a redirect to `/dashboard/security` decided from the fresh DB role, never the delete card — pinned in Task 5.
- Google-only student opens `/dashboard/security`: expect no sign-in email card (their email belongs to Google) — pinned in Task 4.
- New student signs up with an OTP code after `sendVerificationEmail` is configured: expect the existing OTP verification still completes — pinned in Task 3.
- Admin self-deletion and staff settings: expect unchanged behavior (the generalized deny must not widen) — pinned in Task 1.
- Existing student whose `user.name` ≠ `fullName`: expect the backfill aligns them and a second run reports 0 changes — pinned in Task 2.

---

### Task 1: Block student self-deletion at the server

**Files:**
- Modify: `src/lib/auth-admin-policy.ts`
- Modify: `src/lib/auth.ts` (import + hook wiring only)
- Test: `src/lib/auth-admin-policy.test.ts`

**Interfaces:**
- Consumes: `normalizeRole()` from `src/lib/account-permissions.ts` (already imported in the policy file); test harness `invoke(path, actor, body, query)` and `store` fixture (`student`=user, `actor`=admin, `root`=superadmin, `legacy`=null role) already in the test file.
- Produces: `enforceAdminEndpointPolicy` denies self-delete for role `user`/null/superadmin/impersonated (admin still allowed); renamed hook `guardUserDeletion(user: { id: string }): Promise<void>` exported from `auth-admin-policy.ts`, wired as the `user.delete.before` database hook in `auth.ts`. No other callers exist (verified by grep).

- [ ] **Step 1: Write the failing tests**

Append after the existing superadmin self-delete tests (~line 408):

```ts
it.each(["/delete-user", "/delete-user/callback"])(
  "student cannot self-delete through %s", async (path) => {
    store.db.verification.push({
      id: "delete-verification", identifier: "delete-account-valid", value: "student",
      expiresAt: new Date(Date.now() + 60_000), createdAt: new Date(), updatedAt: new Date(),
    });
    await expect(invoke(path, "student", {}, { token: "valid" }))
      .rejects.toMatchObject(forbidden);
    expect(store.db.user.some((u) => u.id === "student")).toBe(true);
  },
);
it("database deletion hook blocks student deletion", async () => {
  const context = await auth.$context;
  await expect(context.internalAdapter.deleteUser("student")).rejects.toMatchObject(forbidden);
  await expect(context.internalAdapter.deleteUser("legacy")).rejects.toMatchObject(forbidden);
  expect(store.db.user.some((u) => u.id === "student")).toBe(true);
  expect(store.db.user.some((u) => u.id === "legacy")).toBe(true);
});
it("admin can still self-delete through the callback", async () => {
  store.db.verification.push({
    id: "delete-verification", identifier: "delete-account-valid", value: "actor",
    expiresAt: new Date(Date.now() + 60_000), createdAt: new Date(), updatedAt: new Date(),
  });
  await invoke("/delete-user/callback", "actor", {}, { token: "valid" });
  expect(store.db.user.some((u) => u.id === "actor")).toBe(false);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/lib/auth-admin-policy.test.ts`
Expected: the two new student/legacy cases FAIL (deletion currently succeeds / resolves).

- [ ] **Step 3: Implement the deny in both guards (`src/lib/auth-admin-policy.ts`)**

In `enforceAdminEndpointPolicy`, replace the self-delete condition (currently `role === "superadmin" || session.session.impersonatedBy`) with:

```ts
if (role === null || role === "user" || role === "superadmin" ||
  session.session.impersonatedBy) deny();
```

(`role` there is already `normalizeRole(persisted.role)`; `null` role means "user" per `normalizeRole`, so legacy null-role accounts are denied too.)

Generalize the database hook: rename `preventSuperadminDeletion` to `guardUserDeletion`. Correction found while implementing: a blanket student deny in the hook breaks staff-initiated removal (`/admin/remove-user` deleting a student must keep working — existing test "superadmin deletes student"). So the hook is actor-aware: superadmin targets always denied; student targets denied only when there is no actor in the auth context or the actor (via `getCurrentAuthContext()`, already imported in this file; read `userId` or `user.id` off `ctx.context.session` — the policy hook stores the verified `{session, user}` pair there) is the student themselves. `normalizeRole(null)` returns `"user"`, so legacy accounts are treated as students. In `src/lib/auth.ts`, update the import (line 12) and the hook wiring (line 129) to `guardUserDeletion`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/lib/auth-admin-policy.test.ts`
Expected: PASS, including the new admin-still-allowed case and all pre-existing cases.

- [ ] **Step 5: Commit**

```bash
git add src/lib/auth-admin-policy.ts src/lib/auth.ts src/lib/auth-admin-policy.test.ts
git commit -m "feat(auth): block student self-deletion at the server"
```

### Task 2: Sync `user.name` from profile + backfill

**Files:**
- Modify: `src/app/(student)/dashboard/onboarding/actions.ts`
- Modify: `src/app/(student)/dashboard/profile/actions.ts`
- Create: `scripts/backfill-student-user-names.ts`
- Test: `src/app/(student)/dashboard/profile/actions.test.ts`, `src/app/(student)/dashboard/onboarding/actions.test.ts`

**Interfaces:**
- Consumes: existing `prisma.studentProfile.upsert/update` writes; test mocking pattern from `src/app/(student)/dashboard/profile/image-actions.test.ts` (mock `@/lib/prisma`, `@/lib/auth-guards`).
- Produces: side effect in both actions — after the profile write succeeds, `prisma.user.update({ where: { id: session.user.id }, data: { name: fullName } })` inside the same try/catch. Backfill script copies `StudentProfile.fullName` → `User.name` for every profile whose user name differs; idempotent.

- [ ] **Step 1: Write the failing tests**

Create `profile/actions.test.ts` following the `image-actions.test.ts` mock pattern (`requireStudent` resolves `{ user: { id: "user_1", ... } }`; prisma mock gains `studentProfile: { update: vi.fn() }` and `user: { update: vi.fn() }`). One happy-path test: submit the valid fixture from `../onboarding/types.test.ts` (`profile` object: firstName "Alex", middleName "Cruz", lastName "Santos", plus its citizenship/address/contactEmail/gender/birthDate/phoneNumber/course/yearLevel; `profileUpdateSchema` omits lrn/studentNumber, so drop those two keys). Both schemas uppercase the name fields, so assert exactly:

```ts
expect(userUpdateMock).toHaveBeenCalledWith({
  where: { id: "user_1" },
  data: { name: "ALEX CRUZ SANTOS" },
});
```

Parallel test in `onboarding/actions.test.ts` against `submitOnboardingAction` with the same fixture (lrn/studentNumber included) asserting the same `user.update` call after `studentProfile.upsert`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- "src/app/(student)/dashboard/profile/actions.test.ts" "src/app/(student)/dashboard/onboarding/actions.test.ts"`
Expected: FAIL — `user.update` never called.

- [ ] **Step 3: Implement the sync**

In `onboarding/actions.ts`, after the `prisma.studentProfile.upsert(...)` call, add:

```ts
await prisma.user.update({
  where: { id: session.user.id },
  data: { name: profile.fullName },
});
```

(`profile` is the object already built above the upsert.) In `profile/actions.ts` `updateProfile`, after the `prisma.studentProfile.update(...)` call, add the same update with `name` set to the joined `[firstName, middleName, lastName].join(" ")` — reuse the `fullName` value already computed in that update's `data` rather than recomputing. Keep both inside the existing try blocks so failures surface as the actions' existing generic errors.

Backfill script `scripts/backfill-student-user-names.ts`, modelled on `scripts/backfill-refunded-requests.ts` (header comment with run command `npx dotenv -e .env.local -- tsx scripts/backfill-student-user-names.ts`, `main()` + catch/finally `$disconnect`): `findMany` student profiles selecting `userId`/`fullName` plus the linked user's `name`, update users whose name differs, log `Synced N student name(s).` (second run logs 0).

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- "src/app/(student)/dashboard/profile/actions.test.ts" "src/app/(student)/dashboard/onboarding/actions.test.ts"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add "src/app/(student)/dashboard/onboarding/actions.ts" "src/app/(student)/dashboard/profile/actions.ts" "src/app/(student)/dashboard/profile/actions.test.ts" "src/app/(student)/dashboard/onboarding/actions.test.ts" scripts/backfill-student-user-names.ts
git commit -m "feat(profile): sync account name from student profile"
```

### Task 3: Enable sign-in email change (server + confirm email)

**Files:**
- Create: `src/components/emails/change-email.tsx`
- Modify: `src/lib/auth.ts`
- Modify: `scripts/preview-emails.ts`
- Test: `src/components/emails/account-emails.test.tsx`

**Interfaces:**
- Consumes: `EmailLayout`, `EmailHeading`, `EmailParagraph`, `EmailButton`, `EmailMeta` from `src/components/emails/email-layout.tsx`; `getResendClient()` already defined in `src/lib/auth.ts`; Better Auth core `/change-email` endpoint (requires `user.changeEmail.enabled` plus `emailVerification.sendVerificationEmail`).
- Produces: default-exported `ChangeEmailEmail({ username, newEmail, verifyUrl }: { username: string; newEmail: string; verifyUrl: string })`; auth config enabling change-email with link verification; later tasks rely on the endpoint being enabled (Task 4 renders the library card against it).

- [ ] **Step 1: Write the failing test**

Append to `account-emails.test.tsx` (same `render` pattern as the existing describes):

```ts
describe("ChangeEmailEmail", () => {
  it("renders the confirm button, new email, link fallback, and expiry", async () => {
    const html = await render(
      ChangeEmailEmail({
        username: "Jules",
        newEmail: "new@email.com",
        verifyUrl: "https://oneclickapp.online/api/auth/verify-email?token=abc",
      }),
    );
    expect(html).toContain("Confirm your new email");
    expect(html).toContain("new@email.com");
    expect(html).toContain("https://oneclickapp.online/api/auth/verify-email?token=abc");
    expect(html).toContain("break-all");
    expect(html).toContain("This link expires in 24 hours for your security.");
    expect(html).toMatch(/<a\b[^>]*background-color:#ca3500/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/components/emails/account-emails.test.tsx`
Expected: FAIL — module/component does not exist.

- [ ] **Step 3: Create the template, then enable the endpoint**

`src/components/emails/change-email.tsx`, modelled line-for-line on `password-reset.tsx`: `EmailLayout preview="Confirm your new email"`, heading `Confirm your new email`, paragraph: `Hi {username}, we received a request to change the sign-in email for your OneClick Credentials account to <strong>{newEmail}</strong>.` (`newEmail` wrapped so it breaks like `userEmail` does in password-reset — check how `break-all` is achieved there and reuse it), second paragraph `If you didn't request this, you can safely ignore this email.`, `EmailButton href={verifyUrl}` labelled `Confirm new email`, and `EmailMeta` with `This link expires in 24 hours for your security.` + paste-link fallback, exactly as in password-reset.

In `src/lib/auth.ts`: inside `user: { ... }` add `changeEmail: { enabled: true }` next to `deleteUser`. Inside `emailVerification: { autoSignInAfterVerification: true }` add `sendVerificationEmail` following the existing Resend callback pattern in the same file:

```ts
sendVerificationEmail: async ({ user, url }) => {
  try {
    await getResendClient().emails.send({
      from: `${process.env.EMAIL_SENDER_NAME} <${process.env.EMAIL_SENDER_ADDRESS}>`,
      to: user.email,
      subject: "Confirm your new email",
      react: ChangeEmailEmail({
        username: user.name || user.email.split("@")[0],
        newEmail: user.email,
        verifyUrl: url,
      }),
    });
  } catch (error) {
    console.error("Failed to send email verification email:", error);
    throw error;
  }
},
```

Import `ChangeEmailEmail` from `@/components/emails/change-email` alongside the existing email imports. In `scripts/preview-emails.ts`, add entry `08-change-email` following the existing entries' shape (username "Jules", a `newEmail`, and a `${APP_URL}/api/auth/verify-email?token=...` URL).

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/components/emails/account-emails.test.tsx`
Expected: PASS.

- [ ] **Step 5: Manual check — OTP signup still works (Review Focus)**

With `npm run dev`: sign up a throwaway email/password account and complete the OTP verification code flow. Expected: verification succeeds exactly as before (the OTP plugin path is unaffected by the new link callback).

- [ ] **Step 6: Commit**

```bash
git add src/components/emails/change-email.tsx src/components/emails/account-emails.test.tsx src/lib/auth.ts scripts/preview-emails.ts
git commit -m "feat(auth): enable verified sign-in email change"
```

### Task 4: Show sign-in email change on the student Security page

**Files:**
- Modify: `src/app/(student)/dashboard/security/page.tsx`

**Interfaces:**
- Consumes: `ChangeEmailCard` from `@daveyplate/better-auth-ui` (same import source as the `ChangePasswordCard`/`TwoFactorCard` already on this page); `hasPassword` already computed in the page; server endpoint enabled in Task 3.
- Produces: credential-account students see, in order: password card, `ChangeEmailCard`, `TwoFactorCard`. Google-only students see password card only (unchanged).

- [ ] **Step 1: Implement**

In the page's JSX stack, render the email card between the password card and the two-factor card, gated on the existing `hasPassword`:

```tsx
{hasPassword && <ChangeEmailCard />}
```

No new imports beyond adding `ChangeEmailCard` to the existing `@daveyplate/better-auth-ui` import. (No unit test: this is a server page with no existing test harness; verification is manual per repo practice.)

- [ ] **Step 2: Verify manually**

Run: `npm run dev`, sign in as (a) an email/password student and (b) a Google-only student.
Expected: (a) Security page shows Change password → Change email → Two-factor; submitting a new email sends the confirm-link email from Task 3 and, after clicking it, sign-in email is the new one while the profile contact email is unchanged. (b) No email card shown.

- [ ] **Step 3: Commit**

```bash
git add "src/app/(student)/dashboard/security/page.tsx"
git commit -m "feat(security): add sign-in email change for students"
```

### Task 5: Redirect students away from `/account/*`

**Files:**
- Modify: `src/lib/account-shell.ts`
- Modify: `src/app/account/[path]/page.tsx`
- Test: `src/lib/account-shell.test.ts`

**Interfaces:**
- Consumes: `requireFreshSession()` from `src/lib/auth-guards.ts`, `normalizeRole()` from `src/lib/account-permissions.ts` (same fresh-role pattern as `src/app/account/layout.tsx`).
- Produces: pure helper `studentRedirectForSegment(segment: string): string` in `account-shell.ts` — `"settings"` → `"/dashboard/profile"`, `"security"` → `"/dashboard/security"`, anything else (incl. `""`) → `"/dashboard"`. `AccountPage` redirects students via this helper; staff rendering unchanged.

- [ ] **Step 1: Write the failing tests**

Add a describe block in `account-shell.test.ts`:

```ts
describe("studentRedirectForSegment", () => {
  it("sends settings to the student profile", () => {
    expect(studentRedirectForSegment("settings")).toBe("/dashboard/profile");
  });
  it("sends security to the student security page", () => {
    expect(studentRedirectForSegment("security")).toBe("/dashboard/security");
  });
  it("sends any other segment home", () => {
    expect(studentRedirectForSegment("api-keys")).toBe("/dashboard");
    expect(studentRedirectForSegment("")).toBe("/dashboard");
  });
});
```

(Import `studentRedirectForSegment` in the test file's existing import list.)

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/lib/account-shell.test.ts`
Expected: FAIL — helper does not exist.

- [ ] **Step 3: Implement helper + page redirect**

Add the helper to `account-shell.ts` next to the other segment helpers. In `src/app/account/[path]/page.tsx`, after extracting `path`, resolve the fresh role in a try/catch (guard failures fall through to rendering, preserving the layout's existing behavior), and call `redirect()` **after** the try/catch — never inside it, since `redirect` throws:

```ts
let isStudent = false;
try {
  const fresh = await requireFreshSession();
  isStudent = normalizeRole(fresh.user.role) === "user";
} catch {
  isStudent = false;
}
if (isStudent) {
  redirect(studentRedirectForSegment(path));
}
```

Imports: `redirect` from `next/navigation`, `requireFreshSession` from `@/lib/auth-guards`, `normalizeRole` from `@/lib/account-permissions`, `studentRedirectForSegment` from `@/lib/account-shell`. Note `normalizeRole(null)` returns `"user"`, so legacy-role students redirect too; an impersonated student session has effective role `user` and also redirects, while a superadmin-impersonated admin does not.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/lib/account-shell.test.ts`
Expected: PASS.

- [ ] **Step 5: Verify manually**

Run: `npm run dev`. As a student: visit `/account/settings` → lands on `/dashboard/profile`; `/account/security` → `/dashboard/security`; `/account/api-keys` → `/dashboard`. As admin and superadmin: both `/account/settings` and `/account/security` render as before.
Expected: redirects happen for students only; staff pages unchanged.

- [ ] **Step 6: Commit**

```bash
git add src/lib/account-shell.ts src/lib/account-shell.test.ts "src/app/account/[path]/page.tsx"
git commit -m "feat(account): redirect students from account pages to workspace"
```

### Task 6: Logout-only avatar menus for students

**Files:**
- Modify: `src/components/dashboard-header.tsx`
- Modify: `src/components/workspace-sidebar.tsx`
- Modify: `src/components/app-sidebar.tsx`
- Test: `src/components/workspace-sidebar.test.tsx`

**Interfaces:**
- Consumes: `UserButton` prop `disableDefaultLinks?: boolean` from `@daveyplate/better-auth-ui` (removes the default Settings link; Sign out remains).
- Produces: `WorkspaceSidebarProps.disableDefaultLinks?: boolean` (default `false`), forwarded to the footer `UserButton`; `AppSidebar` passes `true`; `AdminSidebar` passes nothing (unchanged). `DashboardHeader`'s `UserButton` gets `disableDefaultLinks` directly.

- [ ] **Step 1: Write the failing test**

In `workspace-sidebar.test.tsx`, extend the `UserButton` mock to surface the prop (keep the `trigger ??` behavior):

```tsx
UserButton: ({ trigger, size, disableDefaultLinks }: import("react").ComponentProps<
  typeof import("@daveyplate/better-auth-ui").UserButton
>) => trigger ?? <button data-user-button={size} data-disable-default-links={String(disableDefaultLinks ?? false)} />,
```

Add assertions to the existing describe (student via `renderAppSidebar(0, 0)`; admin via the existing `AdminSidebar` render):

```ts
expect(html).toContain('data-disable-default-links="true"'); // student sidebar
// admin sidebar render:
expect(html).toContain('data-disable-default-links="false"');
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/components/workspace-sidebar.test.tsx`
Expected: FAIL — student sidebar renders `"false"`.

- [ ] **Step 3: Implement**

- `workspace-sidebar.tsx`: add `disableDefaultLinks?: boolean` to `WorkspaceSidebarProps`, destructure with default `false`, pass `disableDefaultLinks={disableDefaultLinks}` to the footer `UserButton`.
- `app-sidebar.tsx`: pass `disableDefaultLinks` to `WorkspaceSidebar`.
- `dashboard-header.tsx`: add `disableDefaultLinks` to its `UserButton` (the top-right avatar). No other header changes; `PublicHeader`, `AdminHeader`, `SuperadminHeader` untouched.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/components/workspace-sidebar.test.tsx`
Expected: PASS.

- [ ] **Step 5: Verify manually**

Run: `npm run dev`. As a student: top-right avatar menu and sidebar-footer avatar menu each show only Sign out. As admin/superadmin: both menus still show Settings + Sign out.
Expected: student menus logout-only everywhere in the dashboard; staff unchanged.

- [ ] **Step 6: Commit**

```bash
git add src/components/dashboard-header.tsx src/components/workspace-sidebar.tsx src/components/app-sidebar.tsx src/components/workspace-sidebar.test.tsx
git commit -m "feat(student): logout-only avatar menus"
```

### Task 7: Full verification and rollout

**Files:**
- None (verification only; the backfill is an environment command, not a commit)

**Interfaces:**
- Consumes: all prior tasks.
- Produces: a green suite, lint-clean tree, and the name backfill run in the target environment.

- [ ] **Step 1: Full test suite**

Run: `npm test`
Expected: PASS (all files, including the five touched/extended suites).

- [ ] **Step 2: Lint**

Run: `npm run lint`
Expected: no errors in touched files.

- [ ] **Step 3: Manual end-to-end pass (`npm run dev`)**

As a student: avatar menus logout-only; direct `/account/settings` → profile, `/account/security` → security; change sign-in email via the confirm link and sign in with the new email; attempt account deletion via `/account/security` is impossible (redirect) and a direct `POST /api/auth/delete-user` with a student session is rejected. As staff: `/account/settings` + `/account/security` unchanged, delete-account card still present.
Expected: all behave as described per task.

- [ ] **Step 4: Run the backfill (rollout, per environment)**

Run: `npx dotenv -e .env.local -- tsx scripts/backfill-student-user-names.ts`
Expected: logs `Synced N student name(s).` with N ≥ 0; running it a second time logs `Synced 0 student name(s).`
