# Account Settings Shell — Header Bar and Back Navigation

## Intent

The `/account/*` pages (settings, security, and the other generated
better-auth-ui views) render bare: no header, sidebar, or way back. Users
reach them from the avatar menu in every shell (public, dashboard, admin,
superadmin), and on mobile the only exit is the browser back button. Give
these pages a shell that belongs to this app — a sticky header bar with a
working Back action, plus our own Account/Security navigation — while
keeping the library's settings cards and form behaviour untouched.

## Goals

- A sticky top bar on all `/account/*` routes, styled like the existing
  headers (`sticky top-0 z-50`, `h-14`, bottom border, blurred background),
  identical in structure on mobile and desktop.
- **Back on the left (chosen placement).** On mobile the bar shows only
  `← Back`, the current section title, and the theme toggle — no
  breadcrumb, so nothing competes with Back. On desktop it shows
  `← Back`, a breadcrumb (section home › current section), and the theme
  toggle. Touch targets stay at least 44px on mobile, matching the
  existing headers (`size-11 sm:size-8` pattern).
- **Back destination (revised):** always the user's role home via the
  existing `getRoleHome` mapping (`user → /dashboard`, `admin → /admin`,
  `superadmin → /superadmin/accounts`), regardless of how they arrived
  at the account page. Resolved with the same authoritative fresh-role
  pattern the auth guards use, so impersonated sessions land correctly.
  This supersedes the original previous-screen/history-fallback design:
  exiting to a predictable home beats depending on history state.
- **Our own section navigation** replacing the library's sidebar/drawer:
  a segmented Account | Security control on mobile, a left nav list on
  desktop, both linking to `/account/settings` and `/account/security`
  (built from `accountViewPaths`), with `aria-current="page"` on the
  active item. Labels match the library's (Account, Security).
- The bar's right side carries only the theme toggle. No avatar menu
  (it would loop back to the same pages) and no notification bell.

## Non-goals

- No changes to the settings cards, their forms, or any auth-client calls.
  Conditional cards (Google provider, 2FA, passkeys, delete account)
  keep working exactly as configured in `AuthUIProvider`.
- No single stacked one-page layout; Account and Security stay separate
  routes with tabs/nav between them.
- No changes to `/dashboard/profile`, `/dashboard/security`, or the
  `/dashboard/settings` redirect — those already live inside the
  dashboard shell.
- No rebuilding of the library's views from individual cards.

## Approaches considered

1. **Default library wrapper + header bar only.** Cheapest, but the page
   body keeps the stock sidebar/hamburger-drawer look. Rejected: the
   point is for the page to feel like part of this app.
2. **Custom shell around the library view (chosen).** Render
   `AccountView` with `hideNav`, and own everything around it: header
   bar, section nav, page framing. Card composition and conditional
   behaviour remain the library's. Slightly more code than (1); no form
   logic is duplicated.
3. **Compose the page from individual exported cards.** Enables layouts
   the wrapper cannot (e.g. one stacked page), but duplicates the
   view-switching logic for no benefit while tabs are wanted. Rejected
   for now; revisit only if a stacked layout is requested later.
4. **Rebuild the forms against the auth client.** Duplicates validation,
   2FA, passkey, and session handling. Rejected outright.

Back placement variants considered: left (chosen, after mockup review —
matches browser/phone back convention, decluttered on mobile by dropping
the breadcrumb) vs. right in the profile-button spot (rejected — mixes
the primary exit action into the utility/avatar cluster every other
header keeps on the right). History-based Back (previous screen with a
home fallback) was the original choice and was superseded by the
always-go-home revision above.

## How it is built

- `src/app/account/layout.tsx` stays the server entry: keep the session
  guard, resolve the role home with the existing fresh-session pattern,
  and hand it to the shell.
- A client shell component (e.g. `src/components/account/account-shell.tsx`)
  owns the sticky bar and the section nav, reads the current section
  from the pathname, and renders `children` beside/below the nav. The
  header reuses the existing `ui/breadcrumb`, `ui/button`, and
  `ui/theme-toggle` pieces and their focus-ring styling.
- `src/app/account/[path]/page.tsx` renders `AccountView` with
  `hideNav` and keeps its container/main landmark (exactly one `main`
  on the page; the shell uses plain layout elements around it).
- Back pushes the `roleHome` prop the layout resolved server-side. No
  history inspection: the destination is the same on every arrival path
  (avatar menu, direct URL, refresh) and for every account sub-page.
- The generated teams/api-keys/organizations routes are not enabled in
  the provider and show no nav item in the library either; the shell
  must not break them, and their bar title falls back to the route
  segment.

## Testing

- Pure helpers (section label from path, back-fallback decision where
  extractable) get unit tests in the style of `role-routing.test.ts`.
- ESLint on touched files; manual check of `/account/settings` and
  `/account/security` at mobile and desktop widths, arriving both from
  the avatar menu and by direct URL (Back lands on the role home either
  way, for each role).
