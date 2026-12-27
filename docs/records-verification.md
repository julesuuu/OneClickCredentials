# Student records, registrar decisions and pickup

**27 December 2026 · `b817abc` · A1, A2 and A4 development results**

The expanded run passed 49 cases, including 40 concurrent trials. Two additional
checks passed for profile and transaction data and for payment after cancellation.
The [staging checklist](superpowers/plans/2026-12-27-system-readiness.md) remains
open for signed-in browser sessions.

## Setup

Applied the committed migrations to disposable PostgreSQL 17.12. Seeded two
students with complete profiles, two registrars and one superadmin. A temporary
Vitest harness supplied a separate session context to each caller. The app's
role checks, server actions, transactions and database constraints ran normally.
Next.js request headers, cache invalidation and outbound email were stubbed.

## Observations

| Check | Result |
| --- | --- |
| A1 · Account lists | The registrar saw the two students. The superadmin saw all five accounts. The student received a forbidden result. |
| A1 · Student records | Each student's request list contained their own requests and corresponding payments. Appointments matched those requests and notices matched the profile. Profile image URLs and student numbers matched the fixtures. All transaction pages together matched each student's request IDs. |
| A1 · Assisted submission | The student retained ownership. The request stored the registrar ID and role; one creation event recorded that registrar. |
| A2 · Duplicate confirmation | Concurrent submissions with one token returned the same request. Distinct tokens for the same document produced an overlap rejection. Each pair left one request, one item and one payment creation event. |
| A2 · Process versus reject | In 20 concurrent trials, exactly one registrar action succeeded per request. Each produced one request notice. Processing retained pending payment; rejection cancelled payment. |
| A2 · Stale data | After advancing the revision in PostgreSQL, both processing and rejection with the old revision required a refresh. The request stayed pending. |
| A4 · Cancellation | Eligible cancellation cancelled both records. A synthetic active online checkout blocked cancellation and both records stayed pending. |
| A4 · Cash versus cancellation | In 20 concurrent trials only one action succeeded per request. Cash won every trial. A separate cancellation-first check confirmed a later cash action was refused and both records remained cancelled. |
| A4 · Pickup and release | Pending cash booking succeeded on day 90. An unopened date and day 91 were refused. Rescheduling to today succeeded. Unpaid request completion was refused. After payment, both appointment and request completed. Repeating request completion left one completion notice. |
| A4 · Calendar | A past appointment accepted no-show. The date helper accepted the current day immediately before Manila midnight and excluded it immediately afterward. |

## Limits and repeatable checks

Concurrent calls used the application pool. The scheduler controlled transaction
ordering; these results cover the observed interleavings. The revision change
was a fixture update. Image checks compared stored URLs. Browser login, file
delivery, interactive edits and actual email delivery still require staging.

The temporary database and harness were removed. The following existing offline
tests passed separately (294 tests across eight files):

```sh
npm test -- account-authorization.test account-permissions.test auth-guards.test \
  request-actor.test appointment-rules.test core.test cancel.test confirmation.test
```

For regression coverage, preserve these scenarios in an opt-in suite that
controls which transaction reaches the payment lock first. Include a case
where cancellation commits while the registrar still has the unpaid record open.
