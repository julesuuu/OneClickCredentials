# Student Request Sidebar Availability Design

## Intent

Keep **New Request** visible to students before their profile is complete, while making clear it is unavailable until onboarding is finished.

## Goals

- Show the request entry in the student sidebar regardless of profile completion.
- Prevent navigating to the request flow through this sidebar entry until the profile is complete.
- Preserve the existing server-side profile guard as protection against direct URL access.

## Non-goals

- Change onboarding requirements or request authorization.
- Change navigation for students with completed profiles.

## Approaches

1. **Visible but disabled until complete (selected):** add a disabled state to the shared workspace sidebar item and use it for **New Request** while onboarding is incomplete. This communicates that the feature exists without implying it is available. The server guard remains authoritative.
2. **Clickable entry redirected to onboarding:** allow the item to navigate, relying on the route guard to redirect. This is less clear because the request entry takes students somewhere other than the labeled destination.
3. **Continue hiding the item:** this prevents access but does not tell students that requests are available after onboarding.

## Design

Keep **New Request** in the student sidebar at all times. When `canRequest` is false, render it as a non-interactive disabled menu item with muted styling and an accessible disabled state (with a lock indicator if supported cleanly by the existing icon treatment). When `canRequest` is true, preserve its existing active-link behavior. The request route's server-side profile guard remains unchanged.

## Constraints and implementation calls

- Extend the existing shared `WorkspaceNavItem`/`WorkspaceSidebar` behavior rather than creating a separate student-only navigation renderer.
- Disabled navigation must not render an actionable link or respond to pointer/keyboard activation.
- Keep completed-profile navigation and other workspaces unchanged.
- Add or update focused tests if the existing test setup covers sidebar navigation; otherwise validate with lint and the project test suite.
