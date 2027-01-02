# Student payment guidance

1. Reproduce the cash-only guidance, missing edit warning and misleading
   checkout action in Chromium with synthetic requests and simulated checkout.
2. Reuse the new-request guidance on existing requests. Put it before the
   action and associate it with the button. Preserve the pending cash explanation.
3. Use the tracker’s existing checkout state to distinguish a new payment,
   an in-progress checkout and a payment awaiting verification. Keep the
   same links, eligibility checks and server actions.
4. Run offline, disposable database and browser tests separately. Check
   lint, types, build and preview. Leave refresh feedback and the legacy
   cancellation notice for the next change.
