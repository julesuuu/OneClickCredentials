# Student Security Page

## Intent

Give students one simple place inside the dashboard to manage how they sign in:
change (or set) their password first, then optionally turn on two-factor
authentication or add a passkey. Keep the page small and optional; no new auth
concepts, no enforcement, no extra account-management screens.

## Goals

- Add a student-facing `/dashboard/security` page inside the existing dashboard
  shell.
- Show three cards, in this order: **Change password**, **Two-factor
  authentication**, then **Passkeys**.
- Handle students who only signed up with Google/GitHub: they see a "Set
  password" flow first, and 2FA becomes available once a password exists.
- Link the page from the student sidebar and show it in the dashboard
  breadcrumb.
- Reuse the auth UI the app already ships so behaviour matches sign-in, reset
  password, and the existing `/account/security` view.

## Non-goals

- No requirement to enable 2FA, and no prompts/reminders before submitting a
  request.
- No active-sessions list, linked-provider management, or delete-account card on
  this page. Those remain available through the existing `/account` view.
- No admin view of a student's 2FA state.
- No change to `/account/*` or to the `/dashboard/settings` → profile redirect.

## Constraints

- Better Auth 1.5 is already configured server-side with `twoFactor` (email OTP
  + TOTP), `emailOTP`, and `passkey`; the client has `twoFactorClient()` and
  `passkeyClient()`.
- `AuthUIProvider` passes `twoFactor={["otp", "totp"]}` and now `passkey`, which
  enables the passkey card and the "Sign in with passkey" button.
- The library's full security bundle only shows its 2FA card when the user has a
  `credential` account linked. `TwoFactorCard` rendered on its own does not do
  that check, so this page must repeat it: OAuth-only students must set a
  password before 2FA is offered.
- Enabling TOTP is a multi-screen flow handled by the library: password prompt →
  backup-codes dialog → `/auth/two-factor?totpURI=…` (scan QR, enter code) →
  global redirect target (`/dashboard`). We are not replacing that flow.
- Rate limits already cover `/two-factor/send-otp`.

## Approaches Considered

1. **Dashboard page built from individual library cards (chosen).** Use
   `ChangePasswordCard`, `TwoFactorCard`, and `PasskeysCard` directly on a new
   page. Least code, consistent behaviour, and passkeys dropped in without
   rework.
2. **Custom forms calling `authClient.changePassword` / `authClient.twoFactor.*`.**
   Full control of layout and copy, but we would rebuild password validation,
   QR setup, backup codes, and error handling. Not worth it for these cards.
3. **Link to `/account/security`.** No new UI, but it leaves the dashboard shell
   and exposes the generic account nav. Poor fit for students.

## Design

### Route and layout

New server page: `src/app/(student)/dashboard/security/page.tsx`.

```
Security
Manage your password, add a second step when you sign in, and use a
passkey for faster sign-in.

┌────────────────────────────────────────────────┐
│ Change password                          Save  │
│ Current password                               │
│ New password                                   │
└────────────────────────────────────────────────┘

┌────────────────────────────────────────────────┐
│ Two-factor authentication    Enable / Disable  │
│ Add an extra layer of security to your account │
└────────────────────────────────────────────────┘

┌────────────────────────────────────────────────┐
│ Passkeys                          Add passkey  │
│ Sign in without a password                     │
└────────────────────────────────────────────────┘
```

- Page wrapper mirrors the profile page: `mx-auto w-full max-w-3xl space-y-5`.
- Heading: `Security`; supporting line as above.
- Cards stack with the library's default gap.
- The server page loads the student's linked accounts once with
  `auth.api.listUserAccounts({ headers })`. The 2FA card renders only when an
  account has `providerId === "credential"`; the password and passkeys cards
  always render.
- No separate 2FA status badge: the card's action label already switches between
  "Enable two-factor" and "Disable two-factor", which is the clearest state
  indicator without adding a second source of truth.

### Card behaviour

**Change password** (`ChangePasswordCard`)

- Email/password students: current password + new password → save. The card
  revokes other sessions on success.

**Set password** (`SetPasswordCard`, custom)

- Google/GitHub-only students see an in-place "Set password" form instead of
  the library's card. The library's version sends a reset email and then
  navigates to `/auth/sign-in`; that is confusing, so we replace it.
- The form posts to a server action that calls `auth.api.setPassword` and then
  refreshes the page. No email round trip and no navigation.
- Better Auth's `setPassword` endpoint is server-only, which is why this state
  needs a server action rather than a client call.
- After the refresh, the card becomes `ChangePasswordCard` and the 2FA card
  appears.

**Two-factor authentication** (`TwoFactorCard`)

- Off: "Enable two-factor" asks for the current password, then shows backup
  codes once, then sends the student through `/auth/two-factor` to scan the QR
  with an authenticator app and confirm a code.
- On: "Disable two-factor" asks for the current password.
- Both TOTP and email OTP are available because the provider already enables
  both.

**Passkeys** (`PasskeysCard`)

- Lists the student's passkeys with their name and created date.
- "Add passkey" starts the browser's WebAuthn prompt. If the session is older
  than `freshAge` (the library default is one day), the card shows a
  session-expired dialog instead and asks the student to sign in again.
- Each passkey can be removed.
- Sign-in gains a "Sign in with passkey" button because the provider now passes
  `passkey`; without that prop the card would enrol passkeys that cannot be
  used.

### Navigation

- `src/components/app-sidebar.tsx`: add `{ title: "Security", url:
  "/dashboard/security", icon: ShieldCheck }` to the existing Menu group after
  Transactions. Existing active-state logic handles the highlight.
- `src/components/dashboard-header.tsx`: add `security: "Security"` to
  `routeLabels` so the breadcrumb reads Dashboard → Security.

## Files

| File | Action |
|------|--------|
| `src/app/(student)/dashboard/security/page.tsx` | Create |
| `src/app/(student)/dashboard/security/SetPasswordCard.tsx` | Create |
| `src/app/(student)/dashboard/security/actions.ts` | Create |
| `src/components/app-sidebar.tsx` | Modify (one nav item) |
| `src/components/dashboard-header.tsx` | Modify (one label) |
| `src/app/providers.tsx` | Modify (`passkey` prop) |

No schema or API route changes. One new server action wraps
`auth.api.setPassword`. Passkeys use the existing `@better-auth/passkey`
plugin, client plugin, and `Passkey` model.

## Verification

- Email/password student: change password; confirm old password fails and other
  sessions are revoked.
- Enable TOTP: password prompt → backup codes → scan QR → code accepted →
  sign-out/sign-in asks for the second factor.
- Enable email OTP, if offered by the flow: code arrives, verification works.
- Disable 2FA: password prompt, then the card returns to "Enable".
- OAuth-only student: enter a new password and confirm it in place; the page
  stays on Security, then shows the normal change-password card and the 2FA
  card.
- Sidebar shows Security on desktop and mobile; breadcrumb updates.
- Add a passkey on a supported browser; the credential appears in the list.
  Sign out, then use "Sign in with passkey" on `/auth/sign-in` and land on the
  dashboard. Remove the passkey and confirm it disappears.
- `npm run lint`, `npm test`, and `npm run build`.

## Future

- Optionally require 2FA before a student can submit a request, if the product
  later needs it.
