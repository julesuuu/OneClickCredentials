# Admin theme and sizing

Proposed for review · 20 December 2026

Staff should be able to scan requests, payment reviews and pickup times quickly.
Keep every element, label, layout, breakpoint, navigation destination and interaction.
Change only the visual treatment of `/admin` and its descendants in both themes.
Student, superadmin, account and public pages retain their current appearance.

## Approaches

Use a refined neutral light theme with the existing burnt orange identity. It gives
status colors room to stand out. A navy institutional theme would give navigation
more visual weight; warm neutrals would make amber warnings less distinct.
Use GitHub Primer Dark Default as requested for dark mode. Keep the app’s orange
primary actions and navigation marker as deliberate exceptions.

## Color roles

Dark values follow [Primer Primitives 11.10.1, Dark Default](https://cdn.jsdelivr.net/npm/@primer/primitives@11.10.1/dist/css/functional/themes/dark.css).
Light values are proposed for this app. Reuse the existing theme switch and fonts.

| Role | Light | Dark |
| --- | --- | --- |
| Page and input surface | `#f6f8fa` (white inputs) | `#0d1117` |
| Cards, header and sidebar | `#ffffff` | `#151b23` |
| Menus and dialogs | `#ffffff` | `#010409` |
| Primary text | `#1f2328` | `#f0f6fc` |
| Secondary text | `#59636e` | `#9198a1` |
| Dividers and card borders | `#d1d9e0` | `#3d444d` |
| Neutral control: rest / hover / pressed | `#f6f8fa` / `#eff2f5` / `#e6eaef` | `#212830` / `#262c36` / `#2a313c` |
| Links and keyboard focus | `#0969da` | `#4493f8` |
| Primary action with white text | `#b54708` | `#b54708` |
| Active navigation marker | `#b54708` | `#ff965c` |

Use the neutral pressed fill and semibold text for the current navigation item.
Keep counts neutral. Reserve amber for pending work, blue for processing, green
for ready and completed work, and red for rejection or destructive actions.
Use muted gray for cancelled requests. Retain explicit labels and distinct shades
for ready and completed in the chart. Check text contrast against actual fills.

## Sizing and hierarchy

Desktop targets in pixels; use rem equivalents for scalable text.

| Element | Target |
| --- | --- |
| Visible page titles | 24/32, semibold |
| Section titles | 16/24, semibold |
| Navigation, form labels, table cells and body | 14/20, medium labels, regular body |
| Supporting text and count badges | 13/18 and 12/16 respectively |
| Expanded sidebar, header | 240 wide, 56 high |
| Navigation rows, icons | 36 high, 16 square |
| Buttons and inputs | 36 high, 6 radius |
| Tables | 44 minimum row height, 12 horizontal padding |
| Cards | 16 padding, 16 gap, 8 radius, 1 border, no shadow |

Keep the dashboard title visually hidden. Give lookup results, attention counts
and pickup times stronger text than supporting details. Use tabular numerals for
times, counts and amounts. Let long labels and multi-line rows grow. Preserve
the mobile drawer, 44px touch targets and 16px mobile input text.

## Implementation boundaries and acceptance

Scope theme variables and sizing overrides to the admin layout. Apply the same
scope to admin menus, dialogs and mobile sheets rendered outside that layout
through portals. Leave shared component defaults unchanged. No new UI dependency.

- Check dashboard, requests, payments, appointments and setup pages at 390, 768
  and 1440px in both modes. Check long names, empty lists and large counts.
- Verify lookup, filters, navigation, theme switching and keyboard focus return
  after closing overlays. Preserve existing table scrolling without page overflow.
- Require 4.5:1 contrast for normal text and 3:1 for necessary control boundaries
  and focus indicators. Strengthen input borders separately from card dividers.
- Confirm student and superadmin screens remain unchanged after navigating away.
