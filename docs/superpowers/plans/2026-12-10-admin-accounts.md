# Admin Accounts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the admin Accounts page from the approved spec — one search-first page for all accounts (admin, student, regular, banned) with create, promote/demote, ban/unban, impersonate, revoke-sessions, and delete actions, folding in the old Students directory.

**Architecture:** A Prisma server action (`listAccounts` / `getAccountDetail`, `requireAdmin()`-guarded) powers search, filters, and pagination over `User` joined with `StudentProfile`, because student-number search is impossible through Better Auth's `listUsers`. Mutations go through the already-enabled Better Auth admin plugin client (`authClient.admin.*`), whose endpoints enforce admin server-side. The detail view follows the existing `RequestRecordDialog` pattern, and `/admin/students` becomes a redirect into the new page.

**Tech Stack:** Next.js 16 (App Router), TypeScript strict, TanStack Query, Prisma/PostgreSQL, Better Auth 1.5.6 admin plugin, shadcn/ui (Table, Dialog, AlertDialog, Select, Badge, Input, Skeleton), sonner toasts, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-10-admin-accounts-design.md`

## Global Constraints

- Page name is **Accounts** everywhere: sidebar item, heading, breadcrumb, route `/admin/accounts`, and the **Create account** button. The button is the single Registrar Orange element on the page (Signal Rule, `DESIGN.md`).
- No role field at creation and no admin via signup: the create form is name, email, temporary password only; every created account starts as a regular user, and admin is granted only via the separate Promote action.
- Role derivation: `role === "admin"` → Admin; otherwise a student profile exists → Student; otherwise Regular user. "Student" is never a stored role value.
- Guardrails: never ban, demote, impersonate, or delete your own account; never demote/delete/ban the last remaining admin; impersonating admins is disabled in the UI (plugin forbids it by default). Blocked actions show a written reason, not just a disabled button.
- Delete requires typing the account's email and warns that the login, student profile, and document requests are permanently removed (schema cascades).
- Search matches name, email, **and** student number, server-side with pagination; filters expose type, banned, and incomplete-profile cuts. Never load all accounts into the browser.
- Status (Admin/Student/Regular, Active/Banned, Profile Complete/Incomplete) is always written in words inside badges, never color alone. Dates and student numbers use mono/tabular treatment. Cards are flat by default (no resting shadows); controls are 44px minimum at phone width, compact at desktop.
- Old `/admin/students` links, including `?student=<profileId>`, must land on the Accounts page with that person found/open. The person-open URL param on the new page is `account=<userId>`.
- No schema migration and no new dependencies expected. Strict TypeScript, existing shadcn/TanStack/server-action patterns, `requireAdmin()` on every new server action. Conventional commits per task.
- No bulk actions, no editing student profile fields, no password reset for existing accounts, no new audit-log system in this work.

## Review Focus

Failure modes the spec implies but unit tests alone will not catch, most likely first. Each names the expected behavior a reasonable person would have; the pinning test is added to the owning task.

1. **Admin-created account cannot sign in.** An admin creates a login with a temporary password and hands it over; the person expects to sign in and land in onboarding. But created users have `emailVerified = false` and password sign-in throws `EMAIL_NOT_VERIFIED` — so creation must set `emailVerified` (Task 6), proven by a real sign-in in Task 6 and re-checked in Task 9.
2. **Impersonated admin stranded with no way back.** After impersonating a student, the admin is browsing as them outside the admin area; a reasonable expectation is an obvious way back that restores the admin session. Pinned by Task 7's manual impersonate → stop round-trip.
3. **Last-admin lockout.** Demoting or deleting the only other admin (or yourself) locks the registrar out of `/admin`. Pinned by Task 1 guard tests and Task 5's disabled-with-reason UI.
4. **Legacy deep link lands nowhere.** Bookmarks, the dashboard lookup, and the activity feed point at `/admin/students?student=<profileId>`; a profile ID is not a user ID, so a naive redirect to `?account=<profileId>` opens nothing. Pinned by Task 2's resolver test and Task 8's manual legacy-link check.
5. **Expired ban still displays as banned.** A timed ban past `banExpires` should read Active, matching what sign-in enforcement does; the stored `banned` flag alone lies. Pinned by Task 1's `isAccountBanned` tests with an injected `now`.

## File Structure

- Create `src/app/(admin)/admin/accounts/account-types.ts` — pure types, type/status derivation, guard evaluation, and the Prisma where-builder. No DB, no React; unit-testable offline.
- Create `src/app/(admin)/admin/accounts/account-types.test.ts` — Task 1 tests.
- Create `src/app/(admin)/admin/accounts/actions.ts` — server actions `listAccounts`, `getAccountDetail`, `resolveStudentProfileUserId` (all `requireAdmin()`).
- Create `src/app/(admin)/admin/accounts/actions.test.ts` — Task 2 tests with mocked Prisma/`requireAdmin`.
- Create `src/app/(admin)/admin/accounts/page.tsx` — thin shell rendering the manager, mirroring `requests/page.tsx`.
- Create `src/app/(admin)/admin/accounts/AccountsManager.tsx` — search, filters, table, pagination, row-open, Create button host.
- Create `src/app/(admin)/admin/accounts/AccountDetailDialog.tsx` — person detail display (Account / Student profile / requests).
- Create `src/app/(admin)/admin/accounts/AccountActions.tsx` — role, ban/unban, impersonate, revoke, delete controls with confirmations.
- Create `src/app/(admin)/admin/accounts/CreateAccountDialog.tsx` — create-login form (no role field).
- Create `src/components/impersonation-bar.tsx` — global "Viewing as … / Stop impersonating" bar.
- Modify `src/components/admin-sidebar.tsx` (Accounts nav item), `src/components/admin-header.tsx` (`accounts` breadcrumb label), `src/app/layout.tsx` (mount the bar).
- Modify `src/app/(admin)/admin/students/page.tsx` — replace with a redirect resolver; delete `src/app/(admin)/admin/students/actions.ts` once nothing imports it.
- Modify `src/app/(admin)/admin/lookup/actions.ts` + `AdminLookup.tsx` (student results carry `userId`, link to `/admin/accounts?account=…`) and `src/app/(admin)/admin/activity.ts` (+ its test) to point at `/admin/accounts`.

---

### Task 1: Account type, status, guard, and query rules (pure logic)

**Files:**

- Create: `src/app/(admin)/admin/accounts/account-types.ts`
- Test: `src/app/(admin)/admin/accounts/account-types.test.ts`

**Interfaces:**

- Consumes: nothing.
- Produces (exact names/types; later tasks rely on these):
  - `export type AccountType = "Admin" | "Student" | "Regular user";`
  - `export interface AccountStudentProfileSummary { id: string; fullName: string; studentNumber: string; course: string; yearLevel: string; isProfileComplete: boolean }`
  - `export interface AccountListItem { id: string; name: string; email: string; emailVerified: boolean; role: string | null; banned: boolean; banReason: string | null; banExpires: string | null; createdAt: string; type: AccountType; isBanned: boolean; studentProfile: AccountStudentProfileSummary | null }`
  - `export interface AccountDetail extends AccountListItem { twoFactorEnabled: boolean; adminCount: number; requests: { id: string; referenceNumber: string; status: string; createdAt: string }[] }`
  - `export interface AccountListQuery { search?: string; type?: "all" | "admin" | "student" | "regular"; banned?: "all" | "banned" | "active"; profileIncomplete?: boolean; page?: number; pageSize?: number }`
  - `export interface AccountListResult { accounts: AccountListItem[]; total: number; page: number; pageSize: number; adminCount: number }`
  - `deriveAccountType(role: string | null | undefined, hasStudentProfile: boolean): AccountType`
  - `isAccountBanned(account: { banned: boolean | null; banExpires: string | Date | null }, now?: Date): boolean` — true only when banned and (no expiry or expiry > now).
  - `evaluateAccountGuards(input: { actorId: string; targetId: string; targetIsAdmin: boolean; adminCount: number }): { canPromote: boolean; promoteDisabledReason: string | null; canDemote: boolean; demoteDisabledReason: string | null; canBan: boolean; banDisabledReason: string | null; canDelete: boolean; deleteDisabledReason: string | null; canImpersonate: boolean; impersonateDisabledReason: string | null }`
  - `buildAccountWhere(query: AccountListQuery, now?: Date): Prisma.UserWhereInput` (type-only import from `@/generated/prisma/client`).

**Guard rules to encode:** self-target blocks demote/ban/delete/impersonate with reason `"This is your own account."`; target-is-admin blocks impersonate with `"Admin accounts cannot be impersonated."`; target is the sole admin (`targetIsAdmin && adminCount <= 1`) blocks demote/ban/delete with `"This is the last admin account."`; promote is blocked only for self (promoting an existing admin is a no-op the UI won't offer — `canPromote` false with reason `"Already an admin."` when targetIsAdmin).

- [ ] **Step 1: Write the failing tests**

```ts
describe("deriveAccountType", () => {
  it("admin role wins over a profile", () => {
    expect(deriveAccountType("admin", true)).toBe("Admin");
  });
  it("non-admin with profile is a Student", () => {
    expect(deriveAccountType("user", true)).toBe("Student");
    expect(deriveAccountType(null, true)).toBe("Student");
  });
  it("non-admin without profile is a Regular user", () => {
    expect(deriveAccountType("user", false)).toBe("Regular user");
  });
});

describe("isAccountBanned", () => {
  const now = new Date("2026-12-10T00:00:00Z");
  it("no-expiry ban is banned", () => {
    expect(isAccountBanned({ banned: true, banExpires: null }, now)).toBe(true);
  });
  it("expired ban is not banned", () => {
    expect(isAccountBanned({ banned: true, banExpires: "2026-12-09T00:00:00Z" }, now)).toBe(false);
  });
  it("future ban is banned; unbanned flag is not", () => {
    expect(isAccountBanned({ banned: true, banExpires: "2026-12-11T00:00:00Z" }, now)).toBe(true);
    expect(isAccountBanned({ banned: false, banExpires: null }, now)).toBe(false);
    expect(isAccountBanned({ banned: null, banExpires: null }, now)).toBe(false);
  });
});

describe("evaluateAccountGuards", () => {
  it("blocks acting on yourself", () => {
    const g = evaluateAccountGuards({ actorId: "a1", targetId: "a1", targetIsAdmin: true, adminCount: 3 });
    expect(g.canDemote).toBe(false);
    expect(g.canBan).toBe(false);
    expect(g.canDelete).toBe(false);
    expect(g.canImpersonate).toBe(false);
    expect(g.demoteDisabledReason).toContain("your own account");
  });
  it("blocks demoting/deleting the last admin, allows with a second admin", () => {
    const last = evaluateAccountGuards({ actorId: "a1", targetId: "a2", targetIsAdmin: true, adminCount: 1 });
    expect(last.canDemote).toBe(false);
    expect(last.canBan).toBe(false);
    expect(last.canDelete).toBe(false);
    const two = evaluateAccountGuards({ actorId: "a1", targetId: "a2", targetIsAdmin: true, adminCount: 2 });
    expect(two.canDemote).toBe(true);
    expect(two.canDelete).toBe(true);
  });
  it("never impersonates admins, allows regular users", () => {
    expect(evaluateAccountGuards({ actorId: "a1", targetId: "a2", targetIsAdmin: true, adminCount: 2 }).canImpersonate).toBe(false);
    expect(evaluateAccountGuards({ actorId: "a1", targetId: "u1", targetIsAdmin: false, adminCount: 1 }).canImpersonate).toBe(true);
  });
});

describe("buildAccountWhere", () => {
  it("searches student number alongside name and email", () => {
    const where = buildAccountWhere({ search: "2024-001" });
    expect(JSON.stringify(where)).toContain("studentNumber");
    expect(JSON.stringify(where)).toContain("2024-001");
  });
  it("student type requires a profile and a non-admin role", () => {
    const where = buildAccountWhere({ type: "student" });
    expect(where).toMatchObject({ studentProfile: { isNot: null } });
  });
  it("active means not banned now, honouring banExpires", () => {
    const now = new Date("2026-12-10T00:00:00Z");
    const where = buildAccountWhere({ banned: "active" }, now);
    expect(JSON.stringify(where)).toContain("banExpires");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- src/app/(admin)/admin/accounts/account-types.test.ts`
Expected: FAIL — module `./account-types` not found.

- [ ] **Step 3: Implement `account-types.ts`**

Pure functions with the exact signatures above. Notes that decide the implementation: Prisma `role: { not: "admin" }` excludes NULL rows in SQL, so "non-admin" must be `OR: [{ role: null }, { role: { not: "admin" } }]`; banned-now / active-now wheres combine `banned` with `banExpires: null` / `gt now` / `lt now` against the injected `now`; profile-incomplete is `studentProfile: { is: { isProfileComplete: false } }`; search is `OR` over `name`, `email`, and `studentProfile: { is: { studentNumber: contains } }`, all `mode: "insensitive"`, trimmed and capped at 160 chars like the lookup action.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm test -- src/app/(admin)/admin/accounts/account-types.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/\(admin\)/admin/accounts/account-types.ts src/app/\(admin\)/admin/accounts/account-types.test.ts
git commit -m "feat: add account type, status, and guard rules"
```

---

### Task 2: Account list/detail server actions

**Files:**

- Create: `src/app/(admin)/admin/accounts/actions.ts`
- Test: `src/app/(admin)/admin/accounts/actions.test.ts`

**Interfaces:**

- Consumes: Task 1's types, `deriveAccountType`, `isAccountBanned`, `buildAccountWhere`; existing `requireAdmin()` from `@/lib/auth-guards` and `prisma` from `@/lib/prisma`.
- Produces:
  - `listAccounts(query?: AccountListQuery): Promise<AccountListResult>` — defaults `page = 1`, `pageSize = 25`; clamps page ≥ 1, pageSize 1–100; orders `createdAt desc`; selects user fields plus `studentProfile` summary; returns ISO strings for dates; `adminCount` is an unfiltered `prisma.user.count({ where: { role: "admin" } })`; `total` counts with the same where.
  - `getAccountDetail(userId: string): Promise<AccountDetail | null>` — user + profile + `twoFactorEnabled`, `adminCount`, and up to 10 most recent requests (`id`, `referenceNumber`, `status`, `createdAt` as ISO string).
  - `resolveStudentProfileUserId(profileId: string): Promise<string | null>` — profile → `userId`.

- [ ] **Step 1: Write the failing tests**

Mock `@/lib/auth-guards` (`requireAdmin` resolves an admin session) and `@/lib/prisma` (`user.findMany/count/findUnique`, `studentProfile.findUnique`), following the mock shape in `src/app/(student)/dashboard/requests/actions.test.ts`. Assert:

```ts
it("lists with student-number search, pagination, and mapped types", async () => {
  // user.findMany resolves one student row; count resolves 1; admin count resolves 2
  const result = await listAccounts({ search: "2024-001", page: 2, pageSize: 25 });
  expect(userFindMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 25, take: 25 }));
  expect(JSON.stringify(userFindMany.mock.calls[0][0].where)).toContain("studentNumber");
  expect(result.accounts[0].type).toBe("Student");
  expect(result.adminCount).toBe(2);
  expect(result.total).toBe(1);
});

it("clamps page and pageSize", async () => {
  await listAccounts({ page: 0, pageSize: 500 });
  expect(userFindMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 0, take: 100 }));
});

it("getAccountDetail returns null for a missing account", async () => {
  // user.findUnique resolves null
  expect(await getAccountDetail("missing")).toBeNull();
});

it("resolveStudentProfileUserId maps profile id to user id", async () => {
  // studentProfile.findUnique resolves { userId: "user_9" }
  expect(await resolveStudentProfileUserId("profile_9")).toBe("user_9");
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/app/(admin)/admin/accounts/actions.test.ts`
Expected: FAIL — module `./actions` not found.

- [ ] **Step 3: Implement `actions.ts`**

`"use server"` file; every export awaits `requireAdmin()` first. Reuse Task 1's `buildAccountWhere(query)` for both `findMany` and `count` so filter and total can never disagree. Map rows to `AccountListItem` (dates via `.toISOString()`, `type` via `deriveAccountType`, `isBanned` via `isAccountBanned`).

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/app/(admin)/admin/accounts/actions.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/\(admin\)/admin/accounts/actions.ts src/app/\(admin\)/admin/accounts/actions.test.ts
git commit -m "feat: add account list and detail server actions"
```

---

### Task 3: Accounts page — search, filters, table, pagination

**Files:**

- Create: `src/app/(admin)/admin/accounts/page.tsx`
- Create: `src/app/(admin)/admin/accounts/AccountsManager.tsx`

**Interfaces:**

- Consumes: `listAccounts` + Task 1 types; `updateWorkspaceParams` from `../workspace-links`; shadcn `Table`, `Badge`, `Input`, `Select`, `Button`, `Skeleton`.
- Produces: URL params `q`, `type`, `banned`, `incomplete`, `page`, and `account` (Task 4 opens detail from `account`); query key `["admin-accounts", paramsObject]`.

- [ ] **Step 1: Implement `page.tsx` and `AccountsManager.tsx`**

`page.tsx` mirrors `requests/page.tsx` (thin shell rendering the client manager). The manager, modeled on `RequestsManager.tsx` + the Students page:

- Heading `Accounts`; search input initialized from `q`, debounced 300ms into the URL (resetting `page` to 1), matching name/email/student number server-side.
- Filter selects: Type (`All accounts` / `Admins` / `Students` / `No profile yet` → `type` param `all|admin|student|regular`), Status (`All` / `Active` / `Banned` → `banned`), and an `Incomplete profiles only` toggle (`incomplete=1`). Changing any filter resets `page` to 1.
- Table columns: Person (name, email below), Type badge (text = derived type), Student (`studentNumber · course · yearLevel` or `—`, year via existing `formatEnumValue`), Profile (`Complete`/`Incomplete`/`—`), Status (`Banned` + reason/expiry small text when `isBanned`, else `Active`), Joined (mono, `date-fns` format `MMM d, yyyy`). First cell is a real `<button>` that sets `?account=<id>` via `updateWorkspaceParams` (keyboard-accessible row open).
- Footer: `Page X of Y · N accounts` with Previous/Next buttons disabled at bounds.
- Loading: skeleton rows. Error: `Could not load accounts · Retry` button calling `refetch()`. Empty: one row, `No accounts match.` No detail dialog yet — rows only set the param.
- Responsive: the table sits in a horizontally scrollable container on phones (existing admin-table behavior); interactive controls are at least 44px tall at phone width and compact (`h-9`-class) at `sm` and up, per `DESIGN.md`.

- [ ] **Step 2: Verify**

Run: `npm run dev`, open `/admin/accounts` signed in as admin. Expected: table loads; searching a known student number returns that student; Type=`Students` hides admins; pagination advances pages; a filter combination with no hits shows the empty row. Then `npm run lint` passes.

- [ ] **Step 3: Commit**

```bash
git add src/app/\(admin\)/admin/accounts/page.tsx src/app/\(admin\)/admin/accounts/AccountsManager.tsx
git commit -m "feat: add accounts page with search, filters, and pagination"
```

---

### Task 4: Person detail dialog (display)

**Files:**

- Create: `src/app/(admin)/admin/accounts/AccountDetailDialog.tsx`
- Modify: `src/app/(admin)/admin/accounts/AccountsManager.tsx` (render dialog when `account` param present)

**Interfaces:**

- Consumes: `getAccountDetail` (Task 2), `AccountDetail` (Task 1), shadcn `Dialog` set, `Skeleton`.
- Produces: `export function AccountDetailDialog({ id, onClose }: { id: string; onClose: () => void })` — same prop shape as `RequestRecordDialog`; query key `["admin-account", id]`. Task 5 renders actions inside this dialog.

- [ ] **Step 1: Implement `AccountDetailDialog.tsx`**

Title = account name, description = email. Sections with headings:

- **Account:** email, Type badge, email-verified (`Verified`/`Not verified`), joined date, two-factor (`On`/`Off` from `twoFactorEnabled`).
- **Student profile:** when present — full name, student number, course, year level, `Complete`/`Incomplete` badge — followed by **Requests** links (`referenceNumber · status`, `href=/admin/requests?request=<id>`, up to 10, or `No requests yet.`). When absent, one line: `No student profile yet.` (never blank fields).
- **Status:** when `isBanned`, show `Banned` plus reason (or `No reason given.`) and expiry (`Until <date>` or `No expiry.`).
- Loading skeleton; not-found state (`Account not found.` with close); closing calls `onClose`, which the manager wires to `updateWorkspaceParams({ account: null })`.
- No action controls in this task; Task 5 mounts `<AccountActions>` below the Status section.

- [ ] **Step 2: Verify**

Run: `npm run dev`; open an admin, a complete-profile student, an incomplete-profile student, and a no-profile user from the list. Expected: correct sections per kind, request links navigate to the request record, close clears `?account=` and returns focus sensibly. `npm run lint` passes.

- [ ] **Step 3: Commit**

```bash
git add src/app/\(admin\)/admin/accounts/AccountDetailDialog.tsx src/app/\(admin\)/admin/accounts/AccountsManager.tsx
git commit -m "feat: show account detail dialog"
```

---

### Task 5: Account actions — role, ban, impersonate, revoke, delete

**Files:**

- Create: `src/app/(admin)/admin/accounts/AccountActions.tsx`
- Modify: `src/app/(admin)/admin/accounts/AccountDetailDialog.tsx` (render `<AccountActions account={detail} />` below Status)

**Interfaces:**

- Consumes: `AccountDetail` (incl. `adminCount`), `evaluateAccountGuards` (Task 1), actor id from `authClient.useSession()`; mutations via `authClient.admin.*` (Task 2's architecture decision). Props: `{ account: AccountDetail; onClose: () => void }` (`onClose` closes the detail dialog after a successful delete). Every mutation unwraps the plugin response: `const unwrap = (res: { data?: unknown; error?: { message: string } }) => { if (res.error) throw new Error(res.error.message); return res.data; }`.
- Produces: nothing for later tasks except invalidated query keys `["admin-accounts"]`, `["admin-account", id]`, `["admin-lookup"]` on settle (same pattern as `RequestRecordDialog`).

- [ ] **Step 1: Implement `AccountActions.tsx`**

One `useMutation` wrapper: `onSuccess` → specific `toast.success`, `onError` → `toast.error(error.message)`, `onSettled` → invalidate the three keys above + `router.refresh()`. Sections, each hidden/disabled per guards with the reason rendered as small text beside the control:

- **Role:** `Promote to admin` or `Demote to regular user` button opening an `AlertDialog` — titles `Promote this account to admin?` / `Demote this admin?`, descriptions stating the consequence in plain words (full registrar access / immediately loses admin access). Calls `setRole({ userId, role: "admin" })` / `role: "user"`.
- **Access:** when not banned, an inline ban form: optional reason `Input`, expiry `Select` (`No expiry` / `7 days` / `30 days`), submit button `Ban account` → `banUser({ userId, banReason: reason.trim() || undefined, banExpiresIn: secondsOrUndefined })` (604800 / 2592000). When banned: reason/expiry recap + `Unban account` behind an `AlertDialog` → `unbanUser({ userId })`.
- **Session:** `Impersonate` (disabled with guard reason for admins/self) behind an `AlertDialog` (`View the app as this person?` — copy notes it creates a temporary session recorded against your admin account) → on success `window.location.href = "/"`. `Revoke all sessions` behind an `AlertDialog` → `revokeUserSessions({ userId })`.
- **Danger zone:** separated block, destructive-styled heading `Delete account`, opening a `Dialog` (not AlertDialog) that requires typing the exact email into an `Input`; the confirm button stays disabled until trimmed case-insensitive equality, and the copy warns login, profile, and requests are permanently removed. Confirm → `removeUser({ userId })`, then close the detail (`onClose` via prop) on settle-success.

- [ ] **Step 2: Verify**

Run: `npm run dev` with throwaway accounts. Expected: promote a regular user (becomes Admin, badge updates, can open `/admin` in a private window); demote back; ban with 7-day expiry + reason (Status shows both, sign-in blocked), unban restores; revoke sessions signs the private-window session out; impersonate a student lands on `/dashboard` as them; impersonate an admin is disabled with reason; delete with wrong email stays disabled, right email removes the account; self-demote/self-delete and last-admin demote are disabled with reasons; canceling any AlertDialog changes nothing. `npm run lint` passes.

- [ ] **Step 3: Commit**

```bash
git add src/app/\(admin\)/admin/accounts/AccountActions.tsx src/app/\(admin\)/admin/accounts/AccountDetailDialog.tsx
git commit -m "feat: add account role, ban, session, and delete actions"
```

---

### Task 6: Create account dialog

**Files:**

- Create: `src/app/(admin)/admin/accounts/CreateAccountDialog.tsx`
- Modify: `src/app/(admin)/admin/accounts/AccountsManager.tsx` (the orange **Create account** button + dialog state)

**Interfaces:**

- Consumes: `authClient.admin.createUser`; `updateWorkspaceParams`; list invalidation.
- Produces: on success the URL gains `account=<newUserId>` so Task 4's dialog opens on the new account.

- [ ] **Step 1: Implement `CreateAccountDialog.tsx`**

Props `{ open, onOpenChange }`. Fields: Name, Email, Temporary password (`type="password"`, `minLength={8}`, required). **No role field — do not send a `role` key.** Submit calls:

```ts
const res = await authClient.admin.createUser({
  name, email, password,
  data: { emailVerified: true },
});
```

The `data.emailVerified` flag is load-bearing: created users are unverified by default and password sign-in rejects unverified users (`EMAIL_NOT_VERIFIED`), so without it the handed-over login cannot sign in (Review Focus #1). Unwrap errors like Task 5 (duplicate email reads `User already exists…` — surface it verbatim inside the dialog). On success: `toast.success("Account created.")`, invalidate `["admin-accounts"]`, close, `updateWorkspaceParams({ account: newId })` so the detail opens on the new account. Pending state on the submit button (`Creating…`, disabled).

- [ ] **Step 2: Verify (includes the sign-in proof)**

Run: `npm run dev`. Create `Test Student <you@example.com>` with a temporary password. Expected: dialog closes, detail opens showing Regular user / No student profile yet; then in a private window sign in with email + temporary password → lands on `/dashboard` onboarding (profile incomplete), proving the created login works. Delete this test account via Task 5's danger zone (typed-email confirmation) as cleanup. Duplicate-email create shows the readable error and creates nothing. `npm run lint` passes.

- [ ] **Step 3: Commit**

```bash
git add src/app/\(admin\)/admin/accounts/CreateAccountDialog.tsx src/app/\(admin\)/admin/accounts/AccountsManager.tsx
git commit -m "feat: create accounts from the accounts page"
```

---

### Task 7: Stop-impersonating bar

**Files:**

- Create: `src/components/impersonation-bar.tsx`
- Modify: `src/app/layout.tsx` (mount inside `ThemeProvider`, after `<Providers>`)

**Interfaces:**

- Consumes: `authClient.useSession()` (session carries `impersonatedBy`), `authClient.admin.stopImpersonating()`.
- Produces: a fixed bottom-center bar rendered only while impersonating, in all areas (student pages included).

- [ ] **Step 1: Implement `impersonation-bar.tsx`**

`"use client"` component. Read `const { data } = authClient.useSession()`; `const impersonatedBy = (data?.session as { impersonatedBy?: string | null } | undefined)?.impersonatedBy;` — if absent, render `null`. Otherwise render a pill bar: `Viewing as {user.name} ({user.email})` + a `Stop impersonating` button that calls `stopImpersonating()`, unwraps errors (toast on failure), then `window.location.href = "/admin"` (full reload so the restored admin session cookie takes over). Styling: fixed bottom, `ring-1`, solid background, `Safe-area` padding respected; it is a floating overlay, so a shadow is permitted here and nowhere else on the page.

- [ ] **Step 2: Verify**

Run: `npm run dev`. Impersonate a student (Task 5), navigate the student dashboard: bar visible with the student's name/email. Click `Stop impersonating` → lands on `/admin` dashboard signed in as the admin; bar gone. Sign in normally → bar never appears. `npm run lint` passes.

- [ ] **Step 3: Commit**

```bash
git add src/components/impersonation-bar.tsx src/app/layout.tsx
git commit -m "feat: add stop-impersonating bar"
```

---

### Task 8: Navigation and Students fold-in

**Files:**

- Modify: `src/components/admin-sidebar.tsx`, `src/components/admin-header.tsx`
- Modify: `src/app/(admin)/admin/students/page.tsx` (replace contents with redirect)
- Delete: `src/app/(admin)/admin/students/actions.ts` (only after confirming zero imports)
- Modify: `src/app/(admin)/admin/lookup/actions.ts`, `src/app/(admin)/admin/lookup/AdminLookup.tsx`
- Modify: `src/app/(admin)/admin/activity.ts`; Test: `src/app/(admin)/admin/activity.test.ts`

**Interfaces:**

- Consumes: `resolveStudentProfileUserId` (Task 2); new-page param `account=<userId>` (Tasks 3–4).

- [ ] **Step 1: Sidebar and header**

Add `Users` icon import from `lucide-react` and `{ title: "Accounts", url: "/admin/accounts", icon: Users }` to the Workspace group (after Dashboard). Add `accounts: "Accounts"` to `routeLabels` in `admin-header.tsx` (keep the `students` label).

- [ ] **Step 2: Students redirect page**

Replace `students/page.tsx` with a server component:

```tsx
import { redirect } from "next/navigation";
import { resolveStudentProfileUserId } from "../accounts/actions";

export default async function AdminStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ student?: string }>;
}) {
  const { student } = await searchParams;
  if (student) {
    const userId = await resolveStudentProfileUserId(student);
    if (userId) redirect(`/admin/accounts?account=${userId}`);
  }
  redirect("/admin/accounts");
}
```

Then grep for `getStudents|getStudentRequests|students/actions` across `src/`; delete `students/actions.ts` only if no imports remain (its jobs are superseded by Task 2).

- [ ] **Step 3: Internal links**

`lookup/actions.ts`: add `userId: true` to the student `select`, and include `userId: s.userId` in the student result objects. `AdminLookup.tsx`: the `Students` link becomes `href="/admin/accounts"` with text `Accounts`; student results link to `` `/admin/accounts?account=${r.userId}` ``. `activity.ts`: change the students href to `/admin/accounts`; update the matching expectation in `activity.test.ts`.

- [ ] **Step 4: Verify**

Run: `npm test -- src/app/(admin)/admin/activity.test.ts src/app/(admin)/admin/accounts` → PASS. `npm run dev`: sidebar shows Accounts and highlights on `/admin/accounts`; breadcrumb reads Accounts; dashboard lookup finds a student by number and opens their detail; `/admin/students` lands on Accounts; `/admin/students?student=<a real profile id>` lands with that person's dialog open; a bogus profile id lands on the plain list. `npm run lint` passes.

- [ ] **Step 5: Commit**

```bash
git add src/components/admin-sidebar.tsx src/components/admin-header.tsx src/app/\(admin\)/admin/students src/app/\(admin\)/admin/lookup src/app/\(admin\)/admin/activity.ts src/app/\(admin\)/admin/activity.test.ts
git commit -m "feat: link accounts page and redirect legacy students routes"
```

---

### Task 9: Full verification

**Files:** none expected; fixes found here get their own conventional commits.

- [ ] **Step 1: Automated checks**

Run: `npm test` → all PASS. `npm run lint` → clean. `npm run build` → succeeds.

- [ ] **Step 2: Manual matrix from the spec**

With throwaway accounts, re-run end-to-end and confirm each: create + temporary-password sign-in lands in onboarding; promote/demote; ban with expiry and unban; impersonate a regular user and stop impersonating back to `/admin`; impersonate-admin blocked; revoke sessions signs the other session out; delete with typed confirmation removes login + profile + requests; self/last-admin guards block with written reasons; legacy `/admin/students` and `?student=` links land correctly; search by student number finds the person; expired ban displays Active. Clean up every throwaway account created along the way.

- [ ] **Step 3: Report**

Summarize what was verified manually vs. by tests, and flag anything unverified. Do not claim the spec items in Step 2 passed without having run them.
