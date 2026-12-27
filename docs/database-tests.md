# Database regression tests

Run `npm run test:db` to check transactions against a fresh PostgreSQL
cluster. The usual `npm test` command stays offline.

## Requirements

- Use a non-root account on Linux or macOS with `initdb` and `pg_ctl`
  from the same PostgreSQL installation. Verified on Linux with PostgreSQL 17.12.
- Install project dependencies and generate the client with `npx prisma generate`.
- Put the PostgreSQL binaries on `PATH`, or set `PG_BIN` to their directory:

```sh
PG_BIN=/usr/lib/postgresql/17/bin npm run test:db
```

No database URL or provider credentials are required. The setup creates
a private temporary directory, starts PostgreSQL with TCP disabled, and
runs `prisma migrate deploy` over a Unix socket. The application uses the
same socket. Each run starts with empty tables. Vitest stops the server
and removes the temporary directory on teardown.

## Coverage

The [suite](../tests/database/readiness.test.ts) runs the application
actions and payment logic against real database constraints and row locks.
It supplies synthetic identities, stubs email and passes synthetic session
data directly to reconciliation.

| Scenario | Expected result |
| --- | --- |
| Webhook and return page confirm the same checkout concurrently | One paid event, notice and email attempt; both callers see paid |
| Checkout amount differs from the local price | Review event; no settlement or cash override |
| Two concurrent cash confirmations | One winning transition, one event and one notice |
| Event insert fails after the payment update | No partial update, notice or send; retry succeeds |
| Book PM, then try to book AM again | Original date and PM remain linked to the request; one notice |
| Email times out after a registrar update | Status and notice persist; repeating the update sends nothing |

These tests do not exercise browser input, live authentication, provider
delivery or webhook verification. Keep those checks in the
[release checklist](production-readiness.md#release-gates).
