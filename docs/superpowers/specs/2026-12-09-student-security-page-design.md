# Student Security Page

## Intent

Give students one simple place inside the dashboard to manage how they sign in:
change (or set) their password first, then optionally turn on two-factor
authentication. Keep the page small and optional; no new auth concepts, no
enforcement, no extra account-management screens.

## Goals

- Add a student-facing `/dashboard/security` page inside the existing dashboard
  shell.
- Show two cards, in this order: **Change password**, then **Two-factor
  authentication**.
- Handle students who only signed up with Google/GitHub: they see a "Set
  password" flow first, and 2FA becomes available once a password exists.
- Link the page from the student sidebar and show it in the dashboard
  breadcrumb.
- Reuse the auth UI the app already ships so behaviour matches sign-in, reset
  password, and the existing `/account/security` view.

## Non-goals

- No requirement to enable 2FA, and no prompts/reminders before submitting a
  request.
- No passkeys in this version. The plugin and database table already exist, so
  adding a passkeys card later needs no schema work.
- No active-sessions list, linked-provider management, or delete-account card on
  this page. Those remain available through the existing `/account` view.
- No admin view of a student's 2FA state.
- No change to `/account/*` or to the `/dashboard/settings` → profile redirect.

## Constraints

- Better Auth 1.5 is already configured server-side with `twoFactor` (email OTP
  + TOTP), `emailOTP`, and `passkey`; the client has `twoFactorClient()`.
- `AuthUIProvider` already passes `twoFactor={["otp", "totp"]}`. It does not
  pass `passkey`, so passkey UI stays hidden.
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
   `ChangePasswordCard` and `TwoFactorCard` directly on a new page. Least code,
   consistent behaviour, and we can add passkeys later without rework.
2. **Custom forms calling `authClient.changePassword` / `authClient.twoFactor.*`.**
   Full control of layout and copy, but we would rebuild password validation,
   QR setup, backup codes, and error handling. Not worth it for two cards.
3. **Link to `/account/security`.** No new UI, but it leaves the dashboard shell
   and exposes the generic account nav. Poor fit for students.

## Design

### Route and layout

New server page: `src/app/(student)/dashboard/security/page.tsx`.

```
Security
Manage your password and add a second step when you sign in.

┌────────────────────────────────────────────────┐
│ Change password                          Save  │
│ Current password                               │
│ New password                                   │
└────────────────────────────────────────────────┘

┌────────────────────────────────────────────────┐
│ Two-factor authentication    Enable / Disable  │
│ Add an extra layer of security to your account │
└────────────────────────────────────────────────┘
```

- Page wrapper mirrors the profile page: `mx-auto w-full max-w-3xl space-y-5`.
- Heading: `Security`; supporting line as above.
- Cards stack with the library's default gap.
- The server page loads the student's linked accounts once with
  `auth.api.listUserAccounts({ headers })`. The 2FA card renders only when an
  account has `providerId === "credential"`; the password card always renders.
- No separate 2FA status badge: the card's action label already switches between
  "Enable two-factor" and "Disable two-factor", which is the clearest state
  indicator without adding a second source of truth.

### Card behaviour

**Change password** (`ChangePasswordCard`)

- Email/password students: current password + new password → save. The card
  revokes other sessions on success.
- Google/GitHub-only students: the card renders "Set password" and sends the
  existing reset-password email. After setting one, the 2FA card appears.

**Two-factor authentication** (`TwoFactorCard`)

- Off: "Enable two-factor" asks for the current password, then shows backup
  codes once, then sends the student through `/auth/two-factor` to scan the QR
  with an authenticator app and confirm a code.
- On: "Disable two-factor" asks for the current password.
- Both TOTP and email OTP are available because the provider already enables
  both.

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
| `src/components/app-sidebar.tsx` | Modify (one nav item) |
| `src/components/dashboard-header.tsx` | Modify (one label) |

No schema, server action, or API route changes.

## Verification

- Email/password student: change password; confirm old password fails and other
  sessions are revoked.
- Enable TOTP: password prompt → backup codes → scan QR → code accepted →
  sign-out/sign-in asks for the second factor.
- Enable email OTP, if offered by the flow: code arrives, verification works.
- Disable 2FA: password prompt, then the card returns to "Enable".
- OAuth-only student: "Set password" sends the reset email; after setting it,
  reloading Security shows the 2FA card.
- Sidebar shows Security on desktop and mobile; breadcrumb updates.
- Passkey UI does not appear.
- `npm run lint`, `npm test`, and `npm run build`.

## Future

- Add a passkeys card by passing `passkey` to `AuthUIProvider` and rendering
  `PasskeysCard` below 2FA.
- Optionally require 2FA before a student can submit a request, if the product
  later needs it.
