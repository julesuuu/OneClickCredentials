# Simplify Sign-In — Remove Email-Code Login, Passkey, and GitHub

Date: 2026-12-13
Status: Approved approach B (full removal); awaiting design approval

## Intent and why

Sign-in currently offers five ways in: email/password, Google, GitHub, an
"Email Code" (OTP) tab, and passkey (`src/app/providers.tsx` feeding
`@daveyplate/better-auth-ui`), plus passkey management on the student
security page. The audience is students at a Philippine school requesting
registrar documents, mostly on phones, and registrar staff. Each extra
option is another failure mode to demo, secure, and maintain (WebAuthn
device quirks, a second OAuth app, OTP deliverability) for sign-in paths
students realistically do not use. This change leaves exactly two ways in:
email/password and Google.

## Goals

- Sign-in page shows only email/password and "Continue with Google".
  No Email Code tab, no passkey button, no GitHub button.
- Security page (`/dashboard/security`) no longer shows a passkeys card.
- Remove the dead machinery, not just the buttons: passkey server/client
  plugins, the `@better-auth/passkey` dependency, the GitHub social
  provider and its env vars, and the `Passkey` Prisma model.
- Help guides (English and Filipino) no longer teach signing in with a code.

## Non-goals

- Sign-up email verification codes stay. The six-digit code sent after
  sign-up (`emailVerification: { otp: true }`, `emailOTP` plugin with
  `overrideDefaultEmailVerification` in `src/lib/auth.ts`) is unchanged.
- Two-factor authentication is unchanged, including email-OTP 2FA
  (`twoFactor` plugin's own `sendOTP`) and TOTP.
- Google sign-in and password-reset-by-link are unchanged.
- Diagrams under `docs/diagrams/` that mention passkey/OTP are historical
  artifacts and are not updated here.
- The unused Facebook env placeholders in `.env.example` are out of scope.
- The `emailOTP` plugin stays server-side (it powers verification codes),
  so its sign-in endpoint technically still exists; only its UI is removed.
  Actively blocking that endpoint is out of scope.

## Constraints

- Existing accounts touched: a user whose *only* sign-in path was GitHub,
  a passkey, or email code — with no credential (password) or Google
  account linked — would lose access. Before dropping anything, count such
  users (read-only query). If the count is non-zero, stop and report before
  proceeding; do not migrate them silently.
- `prisma/migrations/` exists, so the schema change goes through a normal
  migration (`prisma migrate dev`), not an ad-hoc table drop.
- Existing passkey rows become useless once the plugin is gone; dropping
  the table is accepted and irreversible.

## Approaches considered

**A. Trim the buttons only.** Remove `emailOTP`/`passkey` flags, the GitHub
button, and `PasskeysCard`. Smallest diff, fully reversible, no DB change —
but leaves the passkey plugin, GitHub provider, and dependency live
server-side with no UI. Rejected: it contradicts the cleanup intent.

**B. Full removal, schema included (chosen).** As in Goals, plus the
`Passkey` model/migration and help-guide edits. Cleanest end state and the
simplest story to defend: students sign in with email/password or Google.

**C. Full code removal, tables dormant.** Like B but keeps the `Passkey`
model. Rejected: dead schema and ER-diagram drift for no real benefit;
re-adding passkey later is a normal feature change either way.

## Decided scope (approach B)

| File | Change |
|---|---|
| `src/app/providers.tsx` | `social.providers: ["google"]`; remove `emailOTP` and `passkey` props; keep `emailVerification: { otp: true }` and `twoFactor: ["otp", "totp"]` |
| `src/lib/auth.ts` | Remove `github` from `socialProviders`; remove `passkey` import and plugin (incl. `rpID`/`rpName`/`origin`); keep `emailOTP` and `twoFactor` plugins and existing rate-limit rules |
| `src/lib/auth-client.ts` | Remove `passkeyClient` import and plugin; keep `emailOTPClient()` (verification UI) |
| `package.json` / lockfile | Uninstall `@better-auth/passkey` |
| `prisma/schema.prisma` | Remove `Passkey` model and `User.passkeys` relation; generate migration |
| `src/app/(student)/dashboard/security/page.tsx` | Remove `PasskeysCard` import/render and the "use a passkey for faster sign-in" copy |
| `.env.example` | Remove `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` |
| `src/lib/auth-admin-policy.test.ts` | Remove the now-dead `GITHUB_*` env stubs |
| `src/app/help/guides.en.ts`, `guides.fil.ts` | Remove sign-in-with-code instructions (OTP guide notes, troubleshooting note); keep all verification-code guidance |
| `PRODUCT.md` | Capability line: drop "passkeys"; email OTP now verification-only |

## Verification

- Read-only pre-check (above) reports zero locked-out accounts, or stops.
- `npm run lint`, `npm test`, `npm run build` pass.
- Manual: `/auth/sign-in` shows only email/password + Google (no Email
  Code tab, no passkey button). Sign-up still sends the six-digit
  verification code and auto-signs-in after verification. Security page
  shows password + 2FA cards only. 2FA email code still arrives.
- `graphify update .` after the code changes (per AGENTS.md).

## Left to the builder

- Whether to also prune the now-unused `"sign-in"` variant from
  `src/components/emails/otp-verification.tsx` and its test case.
- Whether `helpGuideForAuthPath` still needs the email-OTP path mapping
  (`src/lib/help-links.ts`) once the tab is gone; keep if harmless.
- Exact migration name/timestamp and final help-copy wording in EN/FIL.
