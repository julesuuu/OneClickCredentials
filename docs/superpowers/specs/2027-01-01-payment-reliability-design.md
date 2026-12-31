# Payment reliability audit

Keep a student from paying twice when checkout, the return page and a webhook
disagree. Give the registrar a reliable way to distinguish an abandoned
checkout from a payment that needs finance review.

## Approaches

Use synthetic sessions with the existing checkout logic, route handlers and
rendered student views. This lets us control delivery order and failures.
An isolated Xendit Test Mode run is still needed to observe a wallet decline
and delayed settlement. Keep that work and database testing on hold.

## Rules

- Confirm only a matching, verified session. The session is the durable key.
  A later payment ID must belong to the same payment. Repeated confirmation
  must produce one paid event and one student notice.
- Resume and end apply to the checkout the student saw. A reservation can be
  abandoned locally only before any provider call has been claimed. Unknown
  creation results require verification; checking status must preserve the
  registrar's one-minute wait from the last actual change.
- Distinguish pending, ended, failed, paid and review states. Tell students
  who were charged or are unsure to contact the registrar before paying again.
  Keep provider errors out of responses and logs.
- Fix only reproduced defects. Use mocked storage and email. Leave the
  database, configuration, schema, credentials and hosted services alone.
