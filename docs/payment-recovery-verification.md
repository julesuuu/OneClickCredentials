# Payment recovery verification — 27 December 2026

**A3: development checks passed; deployed delivery pending.** Application revision
`1195b49`. See the [release checklist](superpowers/plans/2026-12-27-system-readiness.md).

## What ran

An isolated PostgreSQL 17.12 database accepted all 31 committed migrations via
`prisma migrate deploy`. `prisma migrate diff --from-config-datasource --to-schema
prisma/schema.prisma` reported no difference. This covers the empty database
part of A7 only. The app used its direct PostgreSQL adapter.

One PHP 100 GCash payment completed in the Xendit development checkout simulator.
The provider returned `COMPLETED` with a payment ID. A temporary Vitest harness
linked that session to a synthetic active attempt. The local webhook handler
and `reconcileReturn` fetched the session from Xendit. The other cases used
synthetic provider responses. All cases used real database transactions.

| Case | Observation |
| --- | --- |
| Sandbox payment with failed commit | A deferred PostgreSQL trigger aborted commit. The handler returned 500. Payment remained pending, attempt active, provider payment ID unset, with zero paid events, paid notices or email calls. After removing the trigger, two concurrent handler calls returned 200 and the return path reported paid. The persisted payment ID matched Xendit. |
| Webhook first | A subsequent return and duplicate callbacks preserved one paid transition. |
| Return first | Later callbacks and another return preserved one paid transition. |
| Concurrent delivery | Two handler calls and a return launched together agreed on paid status. |
| Unknown attempt without session ID | Rechecking retained `UNKNOWN`. A retry was refused and only one attempt existed. |
| Expiry followed by late success | Expiry allowed a new attempt. A late completion on the old attempt created one review event and left the replacement current and pending. |
| Registrar recovery | Missing confirmation and release inside 60 seconds were refused. With an aged synthetic attempt and simulated confirmation, only one of two concurrent releases succeeded. One event recorded the registrar. Two simultaneous retry reservations returned the same new attempt. |

Across the four completed fixtures, PostgreSQL contained four paid payments,
four `PAID` events and four `PAYMENT_PAID` notices. Each fixture produced one
call to the email stub. The expected rollback error was confined to the first
case. The existing targeted suite also passed 33 tests:

```sh
npm test -- recovery.test.ts checkout-attempts.test.ts xendit/webhook/route.test.ts
```

## Limits and release follow-up

The seven database checks used a temporary harness, separate from the 33
repeatable tests. No changes to application code or the shared development
database were required. The sandbox checkout used placeholder return URLs.
Callbacks were invoked locally with a test token. The registrar identity and
provider confirmation in the manual recovery case were simulated.

1. Repeat on staging with the real app return URL, configured webhook endpoint
   and test mail sink. Capture delivery status and provider retry history.
2. Compare one sandbox settlement with one local paid transition, matching
   amount and currency, and one visible student notice. Check both screens
   after refresh. Verify the deployment's database connection mode.
3. Rehearse an unresolved checkout with an authenticated registrar. Confirm
   the provider has no checkout or payment before authorizing any retry.
   Record who made the decision. Escalate conflicting evidence.
4. Turn the database cases into an opt-in regression suite with isolated
   fixtures before changing reconciliation logic. Keep provider credentials,
   payment links and raw callback data out of the repository.
