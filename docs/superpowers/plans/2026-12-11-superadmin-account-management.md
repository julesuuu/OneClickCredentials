# Superadmin Account Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give superadmins a dedicated account-management workspace while limiting admins to managing regular users and impersonating students.

**Architecture:** Reuse the current account-management feature through separate admin and superadmin route entries. Centralize actor/target permissions, enforce them in server actions and Better Auth hooks, and resolve privileged actors from the database. Keep registrar authorization admin-only.

**Tech Stack:** Next.js 16, React 19, TypeScript, Better Auth, Prisma/PostgreSQL, TanStack Query, shadcn/ui, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-11-superadmin-account-management-design.md`

## Global Constraints

- Use the existing Next.js, Prisma, and Better Auth stack.
- No arbitrary role editor, organization system, or registrar redesign.
- Superadmins do not receive registrar access merely by holding the superadmin role.
- Existing admins remain admins; none are automatically promoted.
- Impersonation does not bypass ordinary student validation or payment rules.
- Other superadmins are visible but not mutable through account-management actions in this version.
- Use the installed Better Auth API; no dependency upgrades are required.
- Do not execute bootstrap or apply database migrations against a live database as part of coding.

## Review Focus

- A cached session says admin after demotion or suspension: current database authorization must deny staff operations (Task 1).
- An admin targets staff through a session token, direct auth API, or crafted filter: no staff data or mutation is allowed (Tasks 2–3).
- A former student promoted to staff still has a student profile: profile presence must not allow impersonation or directory exposure (Tasks 2–3).
- A superadmin stops impersonating, follows an old registrar link, or switches accounts in the same browser: correct routing and cache isolation must hold (Task 4).
- A duplicate impersonated request is retried after its actor changes: preserve original attribution and existing submit-token behavior (Task 5).

## File Structure

- `src/lib/account-permissions.ts`: pure role normalization and actor/target capability decisions.
- `src/lib/account-authorization.ts`: persisted actor/target lookup and account-query scope.
- `src/lib/auth-guards.ts`: shared authenticated-session resolution and role-specific guards.
- `src/lib/auth-admin-policy.ts`: Better Auth endpoint-specific target validation.
- `src/lib/auth-access-control.ts`: Better Auth role permission definitions, safe for server/client imports.
- `src/lib/auth.ts`, `src/lib/auth-client.ts`: connect policy and custom roles.
- Existing `src/app/(admin)/admin/accounts/` files: retain shared feature here to preserve current imports; both route entries reuse it. Route location confers no permission.
- New `src/app/(superadmin)/superadmin/{layout.tsx,page.tsx,accounts/page.tsx}` and `src/components/superadmin-{sidebar,header}.tsx`: dedicated workspace shell.
- `src/lib/role-routing.ts`: pure role-to-home mapping.
- `src/lib/request-actor.ts`: resolve and validate impersonating staff for attribution.
- `scripts/bootstrap-superadmin.ts`, `src/lib/bootstrap-superadmin.ts`: explicit initial provisioning.
- Colocated `*.test.ts` files: permission, endpoint, routing, bootstrap, and attribution regressions.

## Task 1: Role policy and fresh-session guards

**Files:** Create `src/lib/account-permissions.ts`, `src/lib/account-authorization.ts`, and their tests; modify `src/lib/auth-guards.ts`; create `src/lib/auth-guards.test.ts`.

**Interfaces:**
- `AppRole = "user" | "admin" | "superadmin"`; `normalizeRole(role: string | null | undefined): AppRole | null`. Null/empty legacy roles map to user; unrecognized or comma-separated roles are denied, not treated as ordinary users.
- `AccountActor = { id: string; role: AppRole }`.
- `AccountTarget = { id: string; role: AppRole | null; hasStudentProfile: boolean }`.
- `AccountAction = "view" | "create" | "ban" | "unban" | "revoke" | "impersonate" | "setRole" | "delete"`.
- `canManageAccount(actor: AccountActor, target: AccountTarget, action: AccountAction): boolean`.
- `requireAccountManager(): Promise<AccountActor>`; `accountVisibilityWhere(actor: AccountActor): Prisma.UserWhereInput`.
- Preserve the session return shape of `requireAdmin()` and `requireStudent()`; add `requireSuperadmin()` with the same shape.

- [ ] Add table-driven tests: admin/student ban and impersonation allowed; admin/admin and admin/superadmin denied; admin role changes/deletion denied; superadmin/admin role changes allowed; superadmin/superadmin view allowed but mutations denied; self mutations denied; impersonation requires a regular user's student profile.
- [ ] Run `npm test -- src/lib/account-permissions.test.ts` and confirm missing implementation fails.
- [ ] Implement pure policy and database-backed authorization. Preserve regular-user creation for admins; superadmins may create users/admins. Neither can create superadmins through the app.
- [ ] Add guard tests with stale cookie role, deleted actor, active/expired ban, staff with a student profile, unauthenticated access, and an impersonated student session. Reject active bans and missing users; staff guards reject impersonated sessions.
- [ ] Implement guards using authoritative stored session/user state, bypassing cookie cache for authorization. Do not trust client-supplied role or session IDs. `requireAdmin` remains strictly admin; student guards exclude both staff roles.
- [ ] Run the three colocated test files; expect PASS.
- [ ] Commit the policy/guard deliverable using `feat(auth): define account management role boundaries`.

## Task 2: Enforce Better Auth endpoint boundaries

**Files:** Create `src/lib/auth-admin-policy.ts`, `src/lib/auth-access-control.ts`, `src/lib/auth-admin-policy.test.ts`; modify `src/lib/auth.ts` and `src/lib/auth-client.ts`.

**Interfaces:**
- Consume Task 1 policy and authoritative actor resolution.
- Export `enforceAdminEndpointPolicy(input: { path: string; body?: unknown; query?: unknown; headers: Headers }): Promise<void>`.
- Export matching `ac` and `roles` definitions for `admin({ ac, roles, adminRoles: ["admin", "superadmin"] })` and supported client plugin configuration.

- [ ] Inspect resolved package version, `node_modules/better-auth/dist/plugins/admin/routes.mjs`, and installed hook types. Confirm middleware timing and session retrieval without recursive hook invocation.
- [ ] Write failing tests covering every installed `/admin/*` endpoint: create, get/list users, update user, set role/password, ban/unban, list/revoke sessions, impersonate/stop, remove user, permission checks. A token-based revocation must resolve the token's owner before authorization.
- [ ] Run `npm test -- src/lib/auth-admin-policy.test.ts`; confirm expected failures.
- [ ] Implement an explicit endpoint allowlist. Admins may create regular users and perform approved actions on regular targets; reject generic updates/password setters for both roles because this feature does not expose them. Superadmins may create `user`/`admin`, set `user`/`admin` roles, and delete regular/admin targets. Reject forged role fields in `data`, role arrays, and attempts to create/assign `superadmin`.
- [ ] Deny Better Auth's generic user-list endpoint to admins; use the scoped application list from Task 3. Permit the list for superadmins. Apply target checks to direct get-user and session endpoints. Handle stop-impersonating separately so an impersonated student can exit.
- [ ] Configure minimum provider permissions plus before-hook target enforcement. Hook decisions use persisted roles, not cached session privileges. Reject unsupported admin endpoints by default.
- [ ] Protect public signup and self-service update/deletion paths: public signup cannot set staff roles; superadmins cannot self-delete through `/delete-user` or its verification callback. Add a database deletion hook to cover alternate provider deletion paths. With superadmin mutations prohibited, the last superadmin cannot be removed through the app.
- [ ] Add integration tests invoking the real configured auth handler/API with mocked database/provider dependencies, proving hooks are wired: admin targeting staff fails, allowed student action succeeds, stale admin denied, stop impersonation succeeds, signup injection denied, and superadmin self-delete denied. Do not settle for testing an unconnected policy helper alone.
- [ ] Run the endpoint and guard suites; expect PASS.
- [ ] Commit using `feat(auth): enforce target-aware account permissions`.

## Task 3: Scope shared account queries and capabilities

**Files:** Modify `src/app/(admin)/admin/accounts/{actions.ts,actions.test.ts,account-types.ts,account-types.test.ts}`, `src/app/(admin)/admin/lookup/actions.ts`; create `src/app/(admin)/admin/lookup/actions.test.ts`.

**Interfaces:**
- Preserve `listAccounts`, `getAccountDetail`, and `resolveStudentProfileUserId` argument signatures.
- Add `AccountCapabilities = Record<AccountAction, boolean>` to account detail responses, computed on the server.
- Extend role labels/types with `"Superadmin"` / `"superadmin"`. Remove the old last-admin-count dependency from action authorization; preserve transport fields only if a remaining caller needs them.

- [ ] Add tests that crafted `role=admin`, `role=superadmin`, legacy `type=admin`, search terms, and direct IDs cannot expand an admin's scope. Include staff with student profiles and a regular user without a profile.
- [ ] Run account action/type tests and confirm new cases fail.
- [ ] Intersect requested filters with `accountVisibilityWhere(actor)` for rows and totals. Admin queries allow only known ordinary roles and explicitly exclude self; superadmins see everyone, including unknown-role accounts as read-only. Do not return staff-wide aggregate counts to admins.
- [ ] Apply visibility in the initial detail query and profile-to-user lookup, before fetching sensitive details/counts. Hidden or absent targets both return null.
- [ ] Populate server-derived capabilities; update labels, filters, and guards to use the centralized policy.
- [ ] Add the same ordinary-user relation scope to student results in `searchAdminWorkspace`. Preserve registrar request search; linked account dialogs still enforce their own scope.
- [ ] Run account and lookup tests; expect PASS.
- [ ] Commit using `feat(accounts): scope account access by actor and target`.

## Task 4: Shared screens and dedicated superadmin routing

**Files:** Modify existing account UI files `AccountsManager.tsx`, `AccountActions.tsx`, `AccountDetailDialog.tsx`, `CreateAccountDialog.tsx`, and `page.tsx`; create superadmin route/shell files from File Structure; create `src/lib/role-routing.ts` and `.test.ts`; modify `src/app/page.tsx`, both existing staff/student layouts, `src/components/impersonation-bar.tsx`, and student pages `transactions/page.tsx`, `requests/new/page.tsx`, `onboarding/page.tsx`.

**Interfaces:**
- `getRoleHome(role: AppRole): string`: user → `/dashboard`, admin → `/admin`, superadmin → `/superadmin/accounts`.
- `AccountsManager({ viewer }: { viewer: AccountActor })`; viewer is supplied by a server guard, used only for presentation/cache scope.
- Pass viewer context through details/actions and embedded account dialogs; queries remain independently authorized.
- Shared query-key factory `accountQueryKeys` in `src/lib/account-query-keys.ts` includes actor ID and role for list/detail keys.

- [ ] Add routing tests asserting all three home paths. Add query-key tests proving different actor IDs/roles do not share results.
- [ ] Run those tests; confirm missing implementation fails.
- [ ] Implement the superadmin layout guarded by `requireSuperadmin`, an Accounts-only workspace sidebar, and a header without registrar lookup. Reuse existing shell primitives and personal-settings controls. `/superadmin` redirects to its accounts page.
- [ ] Update root and role redirects to use authoritative roles and avoid redirect loops. Guard account-only and registrar route entries distinctly.
- [ ] Reuse account manager in both pages. Admins see no staff role filters; superadmins see all three roles. Unknown persisted roles display read-only rather than being mislabeled as regular.
- [ ] Render actions from server-returned capabilities. Preserve existing confirmation/error behavior and self-account visibility for superadmins. Remove obsolete last-admin restrictions: staff creation is now the superadmin's responsibility.
- [ ] Extend create dialog with `user`/`admin` selection for superadmins only; admins retain regular-user creation. Pass an explicit approved role to Better Auth and update success copy to match. Do not introduce a superadmin selector.
- [ ] Scope query keys and invalidations to the viewer. Clear account caches on session identity changes and before impersonation transitions. Preserve embedded dialog callers with the same context plumbing.
- [ ] Hide registrar action links in superadmin account details while retaining account-support information. Route successful stop-impersonating through `/` for fresh role-based destination resolution.
- [ ] Audit direct student actions for raw session use and replace authorization with the student guard where necessary, including request creation. Staff cannot bypass layout restrictions through server actions.
- [ ] Run routing/query-key and existing workspace-link tests, then `npx tsc --noEmit`; expect PASS.
- [ ] Manually verify both workspaces, loading/empty/error states, mobile layout, keyboard dialogs, creation, filtered deep links, account switching, and impersonation round trips for each staff role.
- [ ] Commit using `feat(accounts): add dedicated superadmin workspace`.

## Task 5: Persist impersonated request attribution

**Files:** Modify `prisma/schema.prisma`; create `prisma/migrations/20261211000000_add_request_actor/migration.sql`, `src/lib/request-actor.ts`, `src/lib/request-actor.test.ts`; modify `src/app/(student)/dashboard/requests/actions.ts` and its existing colocated tests.

**Interfaces:**
- Add nullable immutable snapshot fields `submittedByStaffId String?`, `submittedByStaffName String?`, `submittedByStaffRole String?` on `DocumentRequest`. No foreign-key cascade: attribution must survive actor deletion.
- `resolveRequestStaffActor(session: typeof auth.$Infer.Session): Promise<{ id: string; name: string; role: "admin" | "superadmin" } | null>`.

- [ ] Write tests: ordinary request has null snapshots; impersonation records authenticated `session.impersonatedBy`, never form-supplied actor data; invalid/deleted/banned/demoted impersonator is rejected; target promoted to staff is rejected.
- [ ] Run the actor and request-action tests; confirm new cases fail.
- [ ] Add the additive nullable-column migration and regenerate Prisma client with `npx prisma generate`. Existing rows remain null; do not invent past attribution.
- [ ] Resolve the original staff identity from trusted session metadata and current database state. Populate snapshots in the same transaction as request creation, keeping `userId` as the student.
- [ ] Preserve existing validation, overlap locking, payment behavior, and submit-token deduplication. Ensure the payment-created event identifies the actual staff actor during impersonation using the existing supported actor representation; retain student ownership through the request.
- [ ] Test retry with the same submit token: return the original request and do not rewrite its snapshots or duplicate payment events. Re-run existing request creation and payment-event tests; expect PASS.
- [ ] Commit using `feat(requests): retain staff attribution for impersonated submissions`.

## Task 6: Bootstrap, deployment notes, and final verification

**Files:** Create `scripts/bootstrap-superadmin.ts`, `src/lib/bootstrap-superadmin.ts`, `src/lib/bootstrap-superadmin.test.ts`, `docs/superadmin-account-management.md`; modify `package.json`.

**Interfaces:**
- `bootstrapSuperadmin(email: string): Promise<"promoted" | "already-superadmin">`.
- `npm run bootstrap:superadmin -- --email someone@example.com` loads `.env.local` using the repository's dotenv/tsx convention. It upgrades an existing verified, unbanned account; it does not create credentials.

- [ ] Write tests for absent email, missing user, unverified/banned account, successful promotion, idempotent rerun for the same superadmin, and refusal to provision a different user when a superadmin exists.
- [ ] Run the bootstrap suite; confirm missing implementation fails.
- [ ] Implement bootstrap in a transaction with a PostgreSQL advisory transaction lock to serialize initial provisioning. Use a fixed documented lock key. Revoke the promoted account's existing sessions and require a new sign-in. Never print credentials or execute automatically on deployment.
- [ ] Document applying the additive migration, deploying code, explicitly bootstrapping the chosen account, and verifying new login routing. Document that existing admins lose peer management and role assignment immediately after deployment. Preserve existing role values otherwise.
- [ ] Run `npm run lint`, `npm test`, `npx tsc --noEmit`, and `npm run build`. Resolve introduced failures; document unrelated/environment failures accurately.
- [ ] Run the manual route/API permission matrix: unauthenticated, user, admin, superadmin, impersonated student; include self/peer staff targets and direct URLs. Use a disposable test database for endpoint/integration checks, never production.
- [ ] Run `graphify update .`, inspect `git diff --check`, and review the final diff against the approved permission table.
- [ ] Commit using `feat(auth): add explicit superadmin bootstrap and rollout guide`.

## Execution Handoff

Recommended: **subagent-driven**, with tasks executed sequentially because policy,
auth hooks, query scoping, and UI depend on each other's interfaces. Independent
review after each task is valuable here: a missed endpoint would defeat the
role boundary even if both account pages look correct.

Native execution is also possible using the same sequence and one final
independent review. No product code has been changed during planning.
