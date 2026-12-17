# Admin List Table Zebra Striping Design

## Intent

Make long admin lists easier to scan by adding subtle alternating row
backgrounds, without changing table behavior or unrelated table pages.

## Scope and goals

- Add zebra striping consistently to all current shared-table pages: Accounts,
  Requests, Appointments, and Document Types.
- Ensure Accounts striping appears for both admins and superadmins, since they
  use the same `AccountsManager`.
- Preserve existing hover feedback, selection behavior, status badges, and
  responsive layouts.

## Non-goals

- Change search, sorting, pagination, or row interactions.
- Add row spacing or grouping.

## Approaches considered

1. **Style each page separately:** limits the styling to known pages, but can
   drift if one table is later updated without the others.
2. **Style the shared table component (chosen):** provides a consistent
   treatment across all current shared-table pages, including Document Types,
   and keeps future tables consistent. Accounts will be striped for both admin
   roles because the manager is shared.

## Design

Use a low-contrast alternating background on body rows through the shared table
component. Keep the current hover treatment visible above the stripe. Do not
alter table headers or empty/loading states.

## Implementation calls

- Add the alternating row treatment to the existing shared shadcn table
  primitives.
- Choose a subtle theme-aware background utility consistent with the current
  Tailwind/shadcn tokens.
- Verify the affected screens retain readable text and hover states, and run
  the project checks appropriate to the styling-only change.
