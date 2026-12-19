# Sidebar Count Meaning Design

## Intent

Make queue counts understandable in both expanded and collapsed sidebars.

## Goals

- Keep visible admin badges numeric-only to avoid visual clutter.
- Expose the admin Requests count's exact pending meaning accessibly.
- Include the count and meaning in collapsed-state tooltips.
- Keep count meanings consistent across admin and student navigation.

## Non-goals

- Changing count calculations, zero-count omission, caps, routes, or navigation.
- Changing the existing theme-token badge appearance.

## Approaches

- **Accessible-only labels:** preserves a compact visual badge, but sighted users
  still have to infer what the number means.
- **Tooltip-only labels:** helps collapsed navigation but leaves expanded
  counts ambiguous.
- **Recommended: numeric-only visible pill plus accessible meaning:** show
  only `6` beside Requests, with “6 pending requests” as its accessible label
  and collapsed tooltip. This preserves the clean visual treatment while
  clarifying the count when read or when the badge is hidden.

## Design

Use the existing `badgeAriaLabel` as the badge's accessible name and the
collapsed tooltip text. Admin Requests says “N pending requests”; Appointments
says “N appointments today”. Do not add visible labels to these admin pills.
The student Transactions badge keeps its existing visible “ready” label and
accessible description. Preserve the existing badge theme, count cap, zero
omission, and destination labels.

## Validation

Test badge text and accessible names for both roles, and verify expanded and
collapsed tooltip content in a browser. Run the sidebar tests, lint,
TypeScript, and `git diff --check`.
