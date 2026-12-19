# Transactions Sidebar Counts — Design

## Intent

Make the Transactions sidebar status understandable at a glance: students should know what the existing ready count means and how many requests need payment.

## Approaches

- **Keep the bare number and clarify only with a tooltip:** smallest change, but the badge remains ambiguous until hover/focus.
- **Use an explicit ready badge and a payment-due count:** chosen. It keeps the compact row while making both action states visible without requiring an interaction.
- **Replace both signals with a full sentence:** clearest in isolation, but takes more sidebar space and is less scannable.

## Design

- Keep **Transactions** as the destination.
- Change the ready badge from a bare number to a compact visible label such as **“3 ready”**; keep the existing `99+` visual cap and expose the exact count and meaning accessibly.
- Replace the boolean “Payment due” subtext with a count, such as **“2 payments due”**, shown only when the count is positive.
- Reuse the Transactions page predicates for both counts so the sidebar does not define different meanings for Ready or payable requests.
- Keep admin badges, navigation, routes, and other sidebar behavior unchanged.

## Constraints and anti-goals

- No new routes or dependencies.
- Do not change payment eligibility or status semantics.
- Do not change the broader transactions page or its actions.
- Preserve a compact, non-alarming neutral status treatment.

## Success checks

- The ready count is visibly labelled and its accessible name describes ready-for-pickup requests.
- Payment-due count matches the existing Transactions page action predicate; zero due requests produce no payment-due subtext.
- Existing admin badge rendering and Transactions navigation remain unchanged.
