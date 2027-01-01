# Prisma Postgres production and Neon testing

Use one Prisma 7 client and the existing PostgreSQL migrations. Production
uses Prisma Postgres. Previews and hosted development use Neon with synthetic
data. Local development can also use local PostgreSQL. Keep unit tests offline
and the database suite on a disposable cluster.

## Approaches

Keeping the Accelerate switch would retain a retiring connection method.
Choosing between two sets of credentials in the app would put production
secrets in test environments. Use one scoped `PG_DATABASE_URL` per deployment
with the current `pg` adapter, four connections and five-second timeouts.
Check the provider against the deployment. Require an explicit, matching
`DIRECT_URL` for Prisma CLI database operations. Generation needs no secrets.

Cache only the list of active document types used to create and edit a
request. Separate the cache by database, revalidate after 60 seconds and
expire it after registrar changes. Keep identity, eligibility, availability
checks at confirmation, payments, bookings and request state live.

This change covers code, tests and deployment instructions. Leave hosted
configuration, records, backups and the schema unchanged. A usage reset
doesn't establish whether a database is empty. Verify the source and target
before choosing a schema-only deployment or a restore with existing data.
