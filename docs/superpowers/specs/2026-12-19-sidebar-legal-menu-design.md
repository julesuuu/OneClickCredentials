# Sidebar Legal Submenu Design

## Intent

Restore access to the four legal pages from student and admin workspaces without
adding four always-visible links to either navigation list.

## Goals

- Add one collapsible Legal parent row after the existing workspace navigation.
- Show the four indented legal-page links when Legal is expanded.
- Start collapsed, but expand automatically while viewing a legal page.
- Make the four existing pages reachable from both workspaces.
- Keep workspace-specific routes (`/dashboard/...` and `/admin/...`).
- Keep the submenu usable when the main sidebar is collapsed and on mobile.
- Keep the existing account/profile menu at the very bottom of each sidebar.
- Keep the account menu trigger in both workspace headers.

## Non-goals

- Changing the legal page content, routes, or landing-page links.
- Changing the existing workspace navigation groups.

## Approaches

- **Popup menu:** one trigger opens a separate list. Compact, but separates
  legal destinations from the sidebar's navigation hierarchy.
- **Inline collapsible submenu (selected):** a Legal parent row expands to
  indented links, matching the shadcn nested-sidebar pattern.

## Design

Add a Legal parent row directly after the workspace navigation in the shared
sidebar. It appears below Help for students and Pickup dates for admins. Its
four indented links use `/dashboard/{privacy-policy,terms-of-service,
data-protection,cookies}` for students and `/admin/{...}` for admins. Start the
submenu collapsed; expand it automatically on a legal route. If the main
sidebar is in icon-only mode, activating Legal expands the sidebar and submenu.
Keep the disclosure keyboard-operable and close the mobile drawer after a link
is selected.

Place the existing Better Auth account menu in a separate sidebar footer,
below navigation and anchored to the bottom. Use the native full profile in
expanded and mobile sidebars and the avatar in icon-only mode.

Preserve the existing legal page content and routes.
