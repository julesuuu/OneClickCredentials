# Unify Sidebar Active State

## Intent

The student sidebar highlights the current page in Registrar Orange, while
the admin sidebar's active item is a barely-distinguishable near-white grey.
Both sidebars should use the same active highlight so the current page reads
clearly in either workspace.

## Diagnosis

Student and admin sidebars share `WorkspaceSidebar`
(`src/components/workspace-sidebar.tsx`) on top of shadcn's
`SidebarMenuButton`, whose default active style is
`data-active:bg-sidebar-accent` (`--sidebar-accent` is `oklch(0.97 0 0)` in
light mode — near-white grey). `AppSidebar` overrides it via
`menuItemClassName="data-[active=true]:bg-primary/10
data-[active=true]:text-primary-text data-[active=true]:font-medium"`;
`AdminSidebar` passes no override and gets the grey default. Superadmin has
no sidebar (header only), so exactly two consumers exist.

## Approaches considered

- **A. Copy the class string into `AdminSidebar`.** Same visual result, but
  the magic string lives in two files and can drift apart again.
- **B. Shared default in `WorkspaceSidebar` (chosen).** The orange active
  classes become the default value of `menuItemClassName` in the shared
  component; `AppSidebar` drops its override. One source of truth, future
  sidebars inherit the same highlight, and the student's rendered classes
  are byte-identical to today.
- **C. Remove the student override (both grey).** Consistent but backwards:
  the grey active state is the weak one and students would lose the visible
  brand-orange current-page signal.

## Change

- `workspace-sidebar.tsx`: give `menuItemClassName` its default value (the
  exact student class string above); the `?? ""` fallbacks at the two call
  sites go away with it.
- `app-sidebar.tsx`: remove the `menuItemClassName` prop.
- `admin-sidebar.tsx`: unchanged — it now inherits the orange active state.

No token, colour, hover, layout, or navigation changes. Dark mode already
works for the student today via the `--primary-text` dark token and
`bg-primary/10`, and admin inherits the same behaviour. The disabled
"New Request" item keeps its current styling path (same classes, same
`isActive` computation in `WorkspaceSidebar`).

## Acceptance

- Student sidebar: active item visually unchanged (orange wash, orange
  text, medium weight) in light and dark mode.
- Admin sidebar: active item shows the same orange highlight instead of
  near-white grey; hover on non-active items unchanged.
- `npm run lint`, `npm test`, `npm run build` pass; `graphify update .`
  run after the change (output is gitignored in this repo).
