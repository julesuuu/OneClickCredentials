# Dedicated superadmin account management

Status: Approved by the user on 2026-12-11.

## Intent

Separate staff account administration from registrar operations. Admins
support regular users, including processing requests through student
impersonation. Superadmins manage accounts in a dedicated workspace.

## Approaches

- **Selected: shared account-management feature, separate routes.** Reuse
  tables, filters, details, and action components with server-enforced
  viewer and target permissions. This keeps behavior consistent.
- Separate implementations would allow independent interfaces but duplicate
  account-management logic and maintenance.

## Routes and navigation

- `/admin/accounts`: regular users and students only. Exclude the acting
  admin, other admins, and superadmins from results, counts, search, and
  detail access.
- `/superadmin/accounts`: all accounts, including the current superadmin.
  This is the superadmin landing page, with account-management navigation.
- Admins retain registrar operations. Superadmins do not receive registrar
  access merely by holding the superadmin role.
- Reuse the existing account UI and visual conventions.

## Permission design

| Action | Admin | Superadmin |
| --- | --- | --- |
| View accounts | Regular users only | Everyone |
| Suspend/reactivate, revoke sessions | Regular users only | Regular users and admins |
| Impersonate | Students only | Students and admins |
| Create admin accounts, promote/demote admins | No | Yes |
| Permanently delete accounts | No | Regular users and admins |
| Registrar operations | Yes | No (except while impersonating an admin) |

Personal settings remain available without permitting self-role changes.
Account creation must use the authentication provider's supported flow;
existing users can also be promoted to admin.

## Proposed implementation calls

- Other superadmins are visible but not mutable through account-management
  actions in this version. Provision superadmins through an explicit
  operator-run bootstrap procedure, never public signup. Existing admins
  remain admins; none are automatically promoted.
- Block self-demotion, self-suspension, and self-deletion. Protect the last
  superadmin, including through authentication-provider self-service routes.
- Keep the existing impersonation indicator and stop-impersonating flow.
  Record the actual staff actor alongside the student identity for requests
  submitted through impersonation. Impersonation does not bypass ordinary
  student validation or payment rules.
- Amended 2026-12-11: a superadmin may impersonate an unbanned admin from
  the superadmin accounts page to work in the existing admin workspace as
  that admin; no admin pages are added to the superadmin workspace, which
  stays account-management only. The impersonator is revalidated fresh
  (still an unbanned superadmin) on privileged calls, the session acts
  strictly as the impersonated admin, and nested impersonation (an
  impersonated admin impersonating a student) is denied so request
  attribution can never hide the origin. Stop impersonating returns to
  `/superadmin/accounts`.

## Enforcement and affected areas

The current Better Auth configuration uses the default `admin()` plugin,
and the existing `requireAdmin` guard recognizes only `admin`. Introduce
explicit role capabilities and target-aware server checks across account
queries, mutations, and Better Auth endpoints. Hiding controls alone is
insufficient. Resolve privileged actor permissions from current persisted
roles so stale session role data cannot preserve revoked access.

Update login redirects, route guards, role labels, account filters,
navigation, and impersonation return routing for `superadmin`. Student
guards must explicitly exclude both staff roles outside impersonation.
Review other account lookup surfaces for staff-account exposure to admins.

## Constraints and non-goals

Use the existing Next.js, Prisma, and Better Auth stack. No arbitrary role
editor, organization system, or registrar redesign. A failure would be
allowing admins to manage peers via direct API requests, or giving
superadmins registrar authority through broad staff checks.

## Verification

Test actor/target permission combinations, filtered lists and detail access,
direct authentication endpoint restrictions, role changes with stale
sessions, bootstrap safeguards, student impersonation attribution and exit,
and route access for all roles. Run lint, relevant tests, type/build checks,
and manual checks of both account workspaces. Refresh the knowledge graph
after implementation.

## Left to implementation planning

Choose shared component placement, the supported Better Auth enforcement
hooks for the installed version, the minimal persisted impersonation audit
representation, and the bootstrap command interface. Preserve existing
account functionality within the permission boundaries above.
