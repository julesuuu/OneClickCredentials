# Database setup and cutover

Use the same Prisma schema and migration directory for both providers. Each
deployment receives one server-only `PG_DATABASE_URL`. Never put credentials
for two environments in one deployment.

| Environment | App connection | Prisma CLI connection |
| --- | --- | --- |
| Vercel Production | `pooled.db.prisma.io` | `db.prisma.io` from the same credential pair |
| Vercel Preview and Development | Neon `ep-…-pooler.…neon.tech` | Same endpoint without `-pooler` |
| Local development | Dedicated Neon test branch or local PostgreSQL | Matching direct Neon URL or same local database |
| Automated tests | Offline unit tests; [disposable PostgreSQL](database-tests.md) for `test:db` | Private socket created by the suite |

## Connections

- Vercel supplies `VERCEL_ENV`. Check the Production, Preview and Development
  scopes and any per-branch overrides. A preview build also has
  `NODE_ENV=production`, so that value cannot select the database.
- Outside Vercel, `DATABASE_TARGET` defaults to `testing`. Use
  `DATABASE_TARGET=production` only in an approved production process. A
  conflicting target, wrong provider or missing runtime URL stops the app.
- For [Prisma Postgres](https://www.prisma.io/docs/postgres/database/connecting-to-your-database),
  copy both URLs from one connection dialog. The app also maps the direct
  Prisma host to its pooled counterpart. A shared hostname cannot identify
  a specific Prisma database. Verify its resource ID in the console.
- For [Neon](https://neon.com/docs/guides/prisma-migrations), start with an
  empty or synthetic-only branch. Use distinct credentials for each environment.
  The CLI may use a separate role on the same compute and database. Never
  point tests at a current or former demo database with records to preserve.
- See [`.env.example`](../.env.example) for local settings. Restart the server
  after changing them. Local PostgreSQL can use a loopback address or a
  single-label Docker service name with verified TLS. Keep secrets out of
  source control and logs.

### Migration jobs

Give the job both `PG_DATABASE_URL` and `DIRECT_URL`. The [CLI config](../prisma.config.ts)
validates the direct connection against the app connection and uses only
`DIRECT_URL` for database operations. Use the same database name and port.
For Prisma Postgres the username and password must also match. The app only
needs `PG_DATABASE_URL`. `prisma generate` works with neither URL set.

When the shell supplies no database settings, the CLI reads `.env.local`.
Supply the entire pair together when injecting environment variables. The CLI
does not fill a partial job configuration from disk. Remove legacy
`DATABASE_MODE` and `DATABASE_URL` settings after checking consumers on older
deployments. The app tolerates the former `postgres` mode during transition.

## Choose the starting data before changing production

A usage allowance reset does not establish that the database is empty.
Prisma projects in the same workspace share the usage allowance. Pooling
limits open connections; each SQL statement still counts toward usage.
Identify the current application, migration and backup targets separately.
Confirm the planned destination, check for existing tables and inspect
`npx prisma migrate status` with the verified pair. Review any failed
migration, unexpected table or divergent history before writing.

| Intended result | Procedure |
| --- | --- |
| Start empty | Prefer a new, empty database. Apply the existing migrations. Set up the first authorized account and catalog separately. |
| Keep existing Prisma records | Rehearse against a restored copy, then apply only pending migrations on the verified database. |
| Carry records over from another provider | Restore a verified, consistent backup including migration history into a separate empty destination first. Check the data, then apply pending migrations. |

For a clean start using an occupied database, obtain explicit approval for
that exact target and the records to remove, verify a recoverable backup,
and stop writers first. Clearing records and applying schema changes are
separate operations. Never run a reset as part of build or deployment.
Demo seeding and demo scenarios are blocked on the production target.

After approval, run the following on the selected target:

```sh
npx prisma migrate deploy
npx prisma migrate status
npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code
```

Require current history and an empty schema diff. Migration scripts do not
transfer data between providers. Before switching traffic, reconcile users,
requests, payment totals, open checkouts, file references and callback
destinations. Pause writes for the final copy. Update the backup job and
[test a restore](database-recovery.md#staging-recovery-runbook). Redeploy and
verify sign-in, requests, registrar changes and payment handling. Retain the
old database without writers. If rollback is needed, pause traffic, reconcile
any new writes, and restore the previous deployment with its verified settings.

## Pooling and caching

The shared Prisma client uses `@prisma/adapter-pg` and a TLS-verified pool of
up to four connections per instance, with five-second connection and idle
timeouts. Account for the total across instances. Vercel manages idle
connections through `attachDatabasePool`. Transactions keep their existing
statement ordering. [Accelerate is being retired](https://www.prisma.io/docs/postgres/database/switch-from-accelerate).

Next.js caches the active document list for the new and edit forms, keyed
by database. Registrar changes expire it immediately. Changes made outside
the app rely on revalidation after 60 seconds. Confirmation checks current
prices and availability in the transaction. Session checks, permissions,
student-specific restrictions, bookings, requests and payment state stay
outside the shared cache.
