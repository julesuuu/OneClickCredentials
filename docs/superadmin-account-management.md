# Superadmin account management: rollout guide

This change separates registrar operations from staff account
administration:

- **Admins** keep registrar operations and manage regular users only.
- **Superadmins** manage all accounts from `/superadmin/accounts` and do
  not receive registrar access merely by holding the superadmin role.

| Action | Admin | Superadmin |
| --- | --- | --- |
| View accounts | Regular users only | Everyone |
| Suspend/reactivate, revoke sessions | Regular users only | Regular users and admins |
| Impersonate | Students only | Students only |
| Create admin accounts, promote/demote admins | No | Yes |
| Permanently delete accounts | No | Regular users and admins |
| Registrar operations | Yes | No |

Other superadmins are visible to a superadmin but are not mutable through
account-management actions. Superadmins are provisioned only through the
explicit bootstrap procedure below.

## Rollout order

Apply the steps in this order. Do not deploy the new code before the
migration.

### 1. Apply the additive migration first

Apply migration `20261211000000_add_request_actor` to the target database
**before deploying the code that accompanies it**, using the project's
normal migration procedure (for example `npx prisma migrate deploy`).

The migration only adds nullable columns (`submittedByStaffId`,
`submittedByStaffName`, `submittedByStaffRole`) to `documentRequest`, so
it is additive and backward compatible: the currently deployed code keeps
working unchanged after the migration is applied. The new code, however,
requires these columns — deploying it before the migration would fail at
runtime.

### 2. Deploy the code

Deploy the application as usual. Nothing in the deployment or startup
hooks provisions a superadmin: existing role values are otherwise
preserved (`user`/no role stays a regular user, `admin` stays an admin),
and **no account is automatically promoted**.

Admins lose peer and role management **immediately** after deployment:
they retain registrar routes, but `/admin/accounts` lists regular users
only and direct API attempts to manage other admins or superadmins,
assign roles, or delete staff accounts are refused by the server.

### 3. Bootstrap the first superadmin explicitly

Choose one **existing, email-verified, unbanned** account and run:

```bash
npm run bootstrap:superadmin -- --email someone@example.com
```

The package script loads `.env.local` using the repository's
`dotenv -e .env.local -- tsx ...` convention (the same convention as
`npm run seed`). Bootstrap never creates a user or credentials and never
prints credentials or secrets; it only promotes the existing account.

Possible outcomes, printed as a single safe line:

- `promoted` — the account is now a superadmin. Its existing sessions are
  revoked in the same transaction, so it must sign in again.
- `already-superadmin` — that existing, verified, unbanned account
  already is a superadmin; rerunning bootstrap for the same account is
  safe and idempotent.
- `refused: <reason>` with a nonzero exit — for example no such account
  (also reported as no such account when a superadmin already exists), an
  unverified or actively banned account (refused even if that account
  already holds the superadmin role), or a different account than the one
  that is already superadmin.

Concurrent bootstrap runs are serialized with a fixed PostgreSQL advisory
transaction lock (`pg_advisory_xact_lock` with key `2026121106`, exported
as `SUPERADMIN_BOOTSTRAP_LOCK_KEY` in `src/lib/bootstrap-superadmin.ts`)
held inside a single Prisma transaction, so two runs cannot both create a
first superadmin.

### 4. Verify the new routing and boundaries

1. Sign in fresh as the bootstrapped account (its old sessions were
   revoked). Confirm it lands on `/superadmin/accounts` and can see all
   accounts, including admins and itself.
2. Sign in as an existing admin. Confirm registrar routes still work,
   while `/admin/accounts` shows regular users only — the admin does not
   see itself, other admins, or superadmins — and peer/role-management
   actions are unavailable and refused if requested directly.
3. Confirm no other account's role changed: existing admins are still
   admins, regular users are still regular users, and nobody was promoted
   automatically.
4. Confirm a superadmin does not gain registrar access from the role
   alone. Impersonation targets students from the admin workspace and,
   from the superadmin page, students and unbanned admins: an impersonated
   admin session lands in `/admin`, acts strictly as that admin, cannot
   impersonate further, loses privileged access if the superadmin is
   demoted or banned, and Stop impersonating returns to
   `/superadmin/accounts`. Admins still cannot impersonate admins or
   superadmins, and nobody can impersonate a superadmin.

## Rollback caveat

The migration is additive, so rolling back the application code after
applying it is safe **with the columns left in place**: older code simply
ignores the extra nullable columns.

Do not drop the `submittedByStaff*` columns as part of an emergency
rollback. Code from this change expects those columns to exist, so
dropping them would break a redeploy or roll-forward until the migration
is re-applied, and dropping columns destroys any stored staff attribution.
Leave the columns in place after a rollback; removing them is a separate,
deliberate migration to consider only once no deployed code references
them and the attributed history is no longer needed.
