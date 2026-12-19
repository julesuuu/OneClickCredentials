# Sidebar Count Badges Design

## Intent

Make numeric sidebar counts feel visually attached to their navigation items
without changing navigation or count meaning.

## Goals

- Give visible sidebar counts a subtle, readable pill background.
- Use existing sidebar theme tokens so the treatment works in light and dark
  themes.
- Apply the same treatment to admin and student sidebar counts.

## Non-goals

- Changing count values, labels, aria labels, positions, or zero-count behavior.
- Changing routes, navigation, permissions, or status logic.

## Approaches

- **Leave plain text:** no change, but counts continue to look visually
  detached.
- **Recommended: theme-token pill:** use the existing sidebar accent background
  and foreground on the shared badge component. This keeps the treatment
  consistent across roles and themes without introducing a new color.
- **Admin-only styling:** limits scope, but creates inconsistency because the
  shared renderer also displays student status counts.

## Design

Apply a low-emphasis `bg-sidebar-accent` and
`text-sidebar-accent-foreground` treatment to count badges rendered by the
shared workspace sidebar. Preserve current badge placement, shape, count
content, accessibility labels, and visibility rules.

## Validation

Verify existing sidebar count tests; render admin and student sidebars in light
and dark themes; run project tests, lint, TypeScript, and `git diff --check`.
