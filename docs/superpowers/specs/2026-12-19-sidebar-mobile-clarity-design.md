# Sidebar Mobile Clarity Design

## Intent

Improve the mobile sidebar at narrow widths and enlarged text without changing
its navigation, status decisions, or overall drawer pattern.

## Goals

- Keep the brand clear of the mobile drawer's Close control at 320px.
- Let navigation labels wrap rather than truncate under enlarged text.
- Preserve existing desktop behavior, routes, status badges, and accessibility
  semantics.

## Non-goals

- Redesigning the sidebar or changing its navigation.
- Changing badge/count behavior.
- Modifying admin/student permissions or database data.

## Approaches

- **Keep as-is:** no implementation cost, but retains the overlap and clipping.
- **Recommended: targeted mobile layout adjustments:** reserve header room for
  Close and permit labels to wrap at narrow widths. This preserves the current
  drawer and menu pattern with the smallest scope.
- **Redesign the drawer header/navigation:** gives more layout flexibility but
  introduces unnecessary structural change for the observed issues.

## Design

Use the existing mobile drawer. Adjust its header layout so the brand does not
occupy the Close control's space, and adjust mobile navigation text behavior so
enlarged labels can wrap and menu rows can grow. Keep standard desktop
truncation/collapsed-sidebar behavior and all route, badge, and status behavior
unchanged.

## Validation

Recheck the drawer at 320×568 and normal mobile width, verify an enlarged-text
stress case has no clipped labels, and run sidebar tests plus lint/type checks
available to the project.
