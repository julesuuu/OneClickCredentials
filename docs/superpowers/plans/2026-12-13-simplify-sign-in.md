# Simplify Sign-In Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove login-with-email-code, passkey, and GitHub sign-in so students sign in only with email/password or Google, including all server/client plugins, dependency, schema model, and help content.

**Architecture:** Pure removal across the Better Auth wiring (`src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/app/providers.tsx`), one Prisma migration dropping the `passkey` table, and copy cleanup in the EN/FIL help guides. The `emailOTP` plugin and `twoFactor` plugin stay server-side; only their sign-in UI entry points change (verification codes and 2FA are unaffected).

**Tech Stack:** Next.js 16, TypeScript strict, Better Auth 1.5 (`@daveyplate/better-auth-ui`), Prisma 7 / PostgreSQL, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-13-simplify-sign-in-design.md`

## Global Constraints

- Sign-in ends with exactly two ways in: email/password and Google. No Email Code tab, no passkey button, no GitHub button.
- Sign-up email verification codes stay: `emailVerification: { otp: true }` in `src/app/providers.tsx` and the `emailOTP` plugin in `src/lib/auth.ts` are unchanged.
- Two-factor authentication is unchanged, including email-OTP 2FA (`twoFactor` plugin's own `sendOTP` in `src/lib/auth.ts`) and TOTP.
- Google sign-in and password-reset-by-link are unchanged.
- Before dropping anything, run the Task 1 read-only lockout count. If it is non-zero, stop and report the count; do not proceed and do not migrate those accounts silently.
- Schema change goes through a normal migration (`npx prisma migrate dev --name remove_passkey`); `prisma/migrations/` exists.
- Diagrams under `docs/diagrams/` are historical and are not updated. The unused Facebook env placeholders in `.env.example` are out of scope.
- After code changes, run `graphify update .` (per AGENTS.md).
- The `emailOTP` plugin stays server-side, so its sign-in endpoint technically still exists; only its UI is removed. Do not add endpoint-blocking middleware.

## Review Focus

- An existing user whose only sign-in path was GitHub/passkey/email-code (no `credential` or `google` account) gets locked out — expected: work stops before any removal if the Task 1 count is non-zero. Pinned by Task 1, Step 1.
- Sign-up verification codes break because someone removes the `emailOTP` plugin or the `emailVerification` prop along with the sign-in tab — expected: a new account still receives a six-digit code and auto-signs-in. Pinned by Task 2, Step 1 (prop kept verbatim) and the Task 5 manual sign-up check.
- Email-OTP 2FA silently disappears if the `twoFactor` plugin is touched while removing `emailOTP` UI — expected: `sendOTP` still sends `type: "two-factor"` mail. Pinned by Task 1, Step 5 grep.
- Plugin/table mismatch after schema removal (app boots expecting a dropped table, or migration drift) — expected: `prisma migrate dev` applies cleanly and the build passes. Pinned by Task 3.
- English and Filipino help guides drift apart, with one language still teaching sign-in-with-code — expected: both guides have the same three sentences removed and no others. Pinned by Task 4 greps.

---

### Task 1: Lockout pre-check and server/client auth removal

**Files:**
- Modify: `src/lib/auth.ts`
- Modify: `src/lib/auth-client.ts`
- Modify: `package.json`, `package-lock.json` (via `npm uninstall`)
- Modify: `.env.example`
- Test: `src/lib/auth-admin-policy.test.ts` (existing suite imports `auth.ts`; env stubs cleaned up here)

**Interfaces:**
- Consumes: nothing.
- Produces: `auth` export from `src/lib/auth.ts` with social providers = Google only and plugins = `nextCookies`, `admin`, `emailOTP`, `twoFactor` (no passkey, no GitHub); `authClient` from `src/lib/auth-client.ts` with plugins `twoFactorClient()`, `adminClient({ ac, roles })`, `emailOTPClient()` (no `passkeyClient()`).

- [ ] **Step 1: Run the lockout pre-check (gate)**

Run this read-only query against the app database (e.g. `psql "$DATABASE_URL"`), or the equivalent Prisma query:

```sql
SELECT count(*) AS locked_out_count
FROM "user" u
WHERE NOT EXISTS (
  SELECT 1 FROM "account" a
  WHERE a."userId" = u.id AND a."providerId" IN ('credential', 'google')
);
```

Expected: `locked_out_count = 0` → continue. If non-zero → **stop**, report the count to the human partner, and do not proceed with Tasks 1–5.

- [ ] **Step 2: Remove GitHub and passkey from `src/lib/auth.ts`**

Delete the import `import { passkey } from "@better-auth/passkey";`, delete the `github` entry from `socialProviders` (leaving only `google`), and delete the whole `passkey({ rpID: ..., rpName: "OneClickCredentials", origin: ... })` plugin invocation from the `plugins` array. Change nothing else in the file — `emailOTP({...})` and `twoFactor({ otpOptions: { async sendOTP ... } })` stay byte-identical.

- [ ] **Step 3: Remove `passkeyClient` from `src/lib/auth-client.ts`**

Delete `import { passkeyClient } from "@better-auth/passkey/client";` and the `passkeyClient(),` entry. Resulting plugins: `twoFactorClient()`, `adminClient({ ac, roles })`, `emailOTPClient()`.

- [ ] **Step 4: Uninstall the dependency and clean env/test stubs**

```bash
npm uninstall @better-auth/passkey
```

Then delete the `GITHUB_CLIENT_ID=""` and `GITHUB_CLIENT_SECRET=""` lines from `.env.example`, and the two `vi.stubEnv("GITHUB_CLIENT_ID", "offline")` / `vi.stubEnv("GITHUB_CLIENT_SECRET", "offline")` lines from `src/lib/auth-admin-policy.test.ts`.

- [ ] **Step 5: Verify**

Run: `npm test`
Expected: PASS (the admin-policy suite imports the real `auth.ts`; it catches broken plugin/import wiring).

Run: `grep -n "passkey\|github" src/lib/auth.ts src/lib/auth-client.ts package.json .env.example; grep -n "sendOTP" src/lib/auth.ts`
Expected: first grep prints nothing; second shows the `twoFactor` `sendOTP` still present.

- [ ] **Step 6: Commit**

```bash
git add src/lib/auth.ts src/lib/auth-client.ts package.json package-lock.json .env.example src/lib/auth-admin-policy.test.ts
git commit -m "refactor(auth): remove passkey and GitHub from server config"
```

### Task 2: Sign-in UI and security page removal

**Files:**
- Modify: `src/app/providers.tsx`
- Modify: `src/app/(student)/dashboard/security/page.tsx`

**Interfaces:**
- Consumes: Task 1's `auth`/`authClient` (no passkey/GitHub server surface).
- Produces: `AuthUIProvider` with `social.providers: ["google"]`, no `emailOTP` prop, no `passkey` prop, `emailVerification: { otp: true }` and `twoFactor: ["otp", "totp"]` kept; `SecurityPage` rendering only `ChangePasswordCard`/`SetPasswordCard` + `TwoFactorCard`.

- [ ] **Step 1: Edit `src/app/providers.tsx`**

Replace the block

```tsx
        social={{
          providers: ["google", "github"],
        }}
        emailOTP
        emailVerification={{
          otp: true,
        }}
        twoFactor={["otp", "totp"]}
        passkey
```

with

```tsx
        social={{
          providers: ["google"],
        }}
        emailVerification={{
          otp: true,
        }}
        twoFactor={["otp", "totp"]}
```

(`emailOTP` and `passkey` are separate props from `emailVerification` in `@daveyplate/better-auth-ui`; removing them kills the Email Code tab and passkey button while keeping verification-code screens.)

- [ ] **Step 2: Edit `src/app/(student)/dashboard/security/page.tsx`**

Remove `PasskeysCard` from the `@daveyplate/better-auth-ui` import, delete the `<PasskeysCard />` line, and change the supporting copy to exactly:

`Manage your password and add a second step when you sign in.`

- [ ] **Step 3: Verify**

Run: `npm run lint && npm test`
Expected: PASS.

Run: `grep -rn -i "passkey" src/app src/lib/auth.ts src/lib/auth-client.ts`
Expected: no matches (the OTP email template's `"sign-in"` variant and `help-links.ts` are intentionally untouched — see "Decided leftovers").

- [ ] **Step 4: Commit**

```bash
git add src/app/providers.tsx "src/app/(student)/dashboard/security/page.tsx"
git commit -m "feat(auth): simplify sign-in to email/password and Google"
```

### Task 3: Schema removal and migration

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/<timestamp>_remove_passkey/migration.sql` (generated)

**Interfaces:**
- Consumes: Task 1 (no code references the `Passkey` model any more).
- Produces: schema with no `Passkey` model and no `User.passkeys` relation; generated Prisma client matching.

- [ ] **Step 1: Edit `prisma/schema.prisma`**

Delete the line `passkeys Passkey[]` (and its surrounding blank line) from `model User`, and delete the entire `model Passkey { ... }` block.

- [ ] **Step 2: Generate the migration and client**

```bash
npx prisma migrate dev --name remove_passkey
npx prisma generate
```

Expected: migration folder created whose SQL drops the `passkey` table; client regenerates without a `Passkey` delegate. (Requires a reachable `DATABASE_URL`; if unavailable, stop and report rather than hand-writing SQL.)

- [ ] **Step 3: Verify**

Run: `npm test && npm run build`
Expected: PASS.

Run: `grep -n -i passkey prisma/schema.prisma`
Expected: no matches.

- [ ] **Step 4: Commit**

```bash
git add prisma/schema.prisma prisma/migrations
git commit -m "refactor(db): remove Passkey model"
```

### Task 4: Help-guide and product-doc cleanup

**Files:**
- Modify: `src/app/help/guides.en.ts`
- Modify: `src/app/help/guides.fil.ts`
- Modify: `PRODUCT.md`

**Interfaces:**
- Consumes: Task 2 (Email Code sign-in no longer exists).
- Produces: guides that teach verification codes only; `PRODUCT.md` capability line without passkeys.

- [ ] **Step 1: Edit `src/app/help/guides.en.ts` (three note strings)**

1. OTP guide, first step note → exactly: `An OTP is a one-time password. If you just created an account, look for “Verify Your Email Address”.` (delete the sentence about signing in with a code / “Your Sign-In Code”)
2. OTP guide, third step note → exactly: `If your code expires, request a new one. For a new account, tap “Resend Verification Email” when it becomes available. Use the most recent code.` (delete the “To sign in, return to the sign-in page, choose “Email Code”, and tap “Send code”.” sentence)
3. Troubleshooting guide, first step note → exactly: `For a new account, tap “Resend Verification Email” when available. Use only the latest code.` (delete the “To sign in, choose “Email Code” again and tap “Send code”.” sentence)

- [ ] **Step 2: Apply the same three removals in `src/app/help/guides.fil.ts`**

1. OTP guide, first step note → exactly: `Ang OTP ay password na isang beses lang magagamit. Kung kakagawa mo lang ng account, hanapin ang “Verify Your Email Address”.`
2. OTP guide, third step note → exactly: `Kung nag-expire na ang code, humingi ng bago. Para sa bagong account, pindutin ang “Resend Verification Email” kapag puwede na. Gamitin ang pinakabagong code.`
3. Troubleshooting guide, first step note → exactly: `Para sa bagong account, pindutin ang “Resend Verification Email” kapag puwede na. Gamitin lang ang pinakabagong code.`

- [ ] **Step 3: Edit `PRODUCT.md` line 41**

Replace `Better Auth with email/password, email OTP, two-factor, passkeys, and the admin plugin.` with `Better Auth with email/password, Google sign-in, email-verification OTP, two-factor, and the admin plugin.`

- [ ] **Step 4: Verify**

Run: `grep -n "signing in with a code\|Sign-In Code\|Email Code” again\|To sign in,\|gagamit ka ng code para mag-sign in\|Para mag-sign in," src/app/help/guides.en.ts src/app/help/guides.fil.ts`
Expected: no matches. (Remaining “Email Code” mentions are the verification-code field in the signup flow and stay.)

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/help/guides.en.ts src/app/help/guides.fil.ts PRODUCT.md
git commit -m "docs(help): remove sign-in-with-code instructions"
```

### Task 5: Final verification

**Files:**
- Modify: `graphify-out/` (regenerated by `graphify update .`)

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces: a clean tree where `grep` finds no passkey/GitHub in app code, and a successful production build.

- [ ] **Step 1: Full automated verification**

Run: `npm run lint && npm test && npm run build`
Expected: all PASS.

Run: `grep -rn -i "passkey\|github" src prisma/schema.prisma .env.example PRODUCT.md --exclude-dir=generated`
Expected: no matches. (Historical mentions under `docs/` and old migration SQL are expected and out of scope.)

- [ ] **Step 2: Manual checks (`npm run dev`)**

- `/auth/sign-in` shows email/password + Google only: no Email Code tab, no “Sign in with passkey”, no GitHub button.
- Sign up with a fresh email: six-digit verification code arrives, entering it verifies and auto-signs-in.
- `/dashboard/security` shows password card + 2FA card only (no passkeys card).
- If the manual sign-up check is impossible (no Resend key locally), state that explicitly instead of claiming it passed.

- [ ] **Step 3: Refresh the knowledge graph and commit**

```bash
graphify update .
git add graphify-out
git commit -m "docs(auth): refresh graph after sign-in simplification"
```

(Only commit `graphify-out` if it changed; skip the commit if the tree is clean.)

---

## Decided leftovers (not tasks)

- **OTP email template `"sign-in"` variant is kept.** `src/components/emails/otp-verification.tsx` keeps its `"sign-in"` type/branches and test case: the `emailOTP` plugin's callback type still includes `"sign-in"`, so removing the variant would break type-checking at the `auth.ts` pass-through. The variant is inert without UI.
- **`helpGuideForAuthPath` `'email-otp'` mapping is kept** in `src/lib/help-links.ts`: the library still generates that auth view path, and it maps to the OTP guide, which now covers verification codes. Harmless if never hit.
