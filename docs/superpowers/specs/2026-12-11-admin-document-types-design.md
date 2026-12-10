# Admin Document Types Polish

## Intent
Make the admin document-types screen easier to scan and use, especially when staff are managing the catalog on narrower screens, while preserving the existing workflow and OneClick Credentials visual system.

## Goals
- Clarify the page heading and primary “Add document type” action.
- Improve table readability and keep row actions understandable and usable at phone widths.
- Make icon-only controls accessible by name and retain clear loading/disabled feedback.
- Keep add/edit dialogs consistent with the existing admin form patterns.

## Non-goals and anti-goals
- Do not change document-type fields, business rules, server actions, or CRUD behavior.
- Do not redesign the admin shell or introduce new visual branding, decorative effects, or unnecessary density.

## Constraints
- Follow `DESIGN.md`: compact admin UI, 4px spacing rhythm, neutral surfaces, hairline dividers, one orange primary action, and status text that remains understandable without color.
- Preserve the current desktop-first admin layout while ensuring the screen holds together on narrow viewports.

## Approaches
- **Focused operational polish (selected):** refine hierarchy, table/actions, responsive handling, and form consistency in the existing screen. This improves the current task without retraining admins.
- **Workflow redesign:** replace the table/dialog model or add new catalog workflows. This is out of scope because the request is to polish the existing screen, not change its product behavior.

## Builder calls
Keep the current table and dialogs on desktop. Give the table a quiet muted header, deliberate column proportions, right-aligned currency values, and a right-aligned action group. Use a compact mobile card presentation so actions stay visible at phone widths; preserve the same fields, CRUD callbacks, and status behavior in both layouts. Prefer targeted responsive/layout and accessibility improvements over shared design-system changes. Validate the existing empty and populated states, plus add/edit interactions where the environment allows.
