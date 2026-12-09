# Student Security Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a student-facing `/dashboard/security` page with change/set password and optional two-factor authentication, linked from the dashboard sidebar and breadcrumb.

**Architecture:** One new server page composes two existing client components from `@daveyplate/better-auth-ui` (`ChangePasswordCard`, `TwoFactorCard`) inside the existing dashboard shell. Navigation is two small edits: one item in `app-sidebar.tsx`, one label in `dashboard-header.tsx`. No auth configuration, schema, server action, or API changes.

**Tech Stack:** Next.js 16 App Router, TypeScript, Tailwind CSS, `@daveyplate/better-auth-ui` 3.4, Better Auth 1.5.

**Spec:** `docs/superpowers/specs/2026-12-09-student-security-page-design.md`

## Global Constraints

- Do not add dependencies.
- Do not modify `src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/app/providers.tsx`, the Prisma schema, or any API route.
- Keep both password change and 2FA optional; do not gate any student flow on 2FA.
- Passkeys stay out of this version. Do not add the `passkey` prop or a passkeys card.
- Use the existing dashboard layout, theme tokens, and shadcn styling. Copy strings exactly as written in this plan.
- Use `@/*` imports; 2-space indentation; double quotes in JSX.
- Run `npm run lint`, `npm test`, and `npx tsc --noEmit` before the final report. `npm run build` may be skipped if local env cannot build; note it if skipped.

## Review Focus

These are the behaviours a student will hit that the type checker cannot catch. Each is verified in the task that owns it.

1. A Google/GitHub-only student must see **Set password**, not a current-password form, and must receive the reset-password email.
2. Enabling TOTP must show backup codes once and complete on `/auth/two-factor`; it must not dead-end before verification.
3. A student with 2FA enabled must see **Disable two-factor**, and after disabling must see **Enable two-factor** again.
4. A signed-out visitor must be redirected to `/auth/sign-in`, and an admin must be redirected to `/admin`, by the existing dashboard layout.
5. At a narrow viewport the sidebar item must be reachable in the mobile sheet, must close the sheet on tap, and the two cards must not overflow horizontally.

---

## Execution Setup

- [ ] **Commit the approved spec and this plan**

```bash
git add docs/superpowers/specs/2026-12-09-student-security-page-design.md \
        docs/superpowers/plans/2026-12-09-student-security-page.md
git commit -m "docs: add student security page design and plan"
```

---

### Task 1: Create the student security page

**Files:**
- Create: `src/app/(student)/dashboard/security/page.tsx`

**Interfaces:**
- Consumes: `ChangePasswordCard` and `TwoFactorCard` from `@daveyplate/better-auth-ui` (default exports already available through the root `AuthUIProvider` in `src/app/providers.tsx`); `auth.api.getSession` and `auth.api.listUserAccounts` from `@/lib/auth`; `headers` from `next/headers`.
- Produces: default export `SecurityPage` (async server component) rendered at `/dashboard/security`.

- [ ] **Step 1: Create the page**

`src/app/(student)/dashboard/security/page.tsx`:

```tsx
import { headers } from "next/headers";
import {
  ChangePasswordCard,
  TwoFactorCard,
} from "@daveyplate/better-auth-ui";
import { auth } from "@/lib/auth";

export default async function SecurityPage() {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  const accounts = session
    ? await auth.api.listUserAccounts({ headers: requestHeaders })
    : [];
  const hasPassword = accounts.some(
    (account) => account.providerId === "credential",
  );

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Security
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your password and add a second step when you sign in.
        </p>
      </div>
      <div className="flex w-full flex-col gap-4 md:gap-6">
        <ChangePasswordCard />
        {hasPassword && <TwoFactorCard />}
      </div>
    </div>
  );
}
```

The card order is deliberate: password first, 2FA second. The `hasPassword` check mirrors what the library's full security bundle does; rendering `TwoFactorCard` alone would otherwise show a password prompt to Google/GitHub-only students. Do not wrap the cards in an extra `Card`. Do not pass `classNames` or `localization`; the library defaults are the copy we want.

- [ ] **Step 2: Lint the new file**

Run: `npx eslint "src/app/(student)/dashboard/security/page.tsx"`
Expected: exit 0, no output.

- [ ] **Step 3: Type-check the project**

Run: `npx tsc --noEmit`
Expected: exit 0, no errors.

- [ ] **Step 4: Verify the route renders**

Run: `npm run dev`, sign in as an email/password student, open `http://localhost:3000/dashboard/security` (or use an existing session).

Expected:
- Heading reads `Security` with the supporting line below it.
- First card is `Change password`.
- Second card is `Two-factor authentication`; its action button reads `Enable two-factor` when off.
- No passkeys card is present.
- For a Google/GitHub-only student, the `Two-factor authentication` card is absent.

If the dev server cannot run in this environment, record that this manual check was skipped and continue.

- [ ] **Step 5: Commit**

```bash
git add "src/app/(student)/dashboard/security/page.tsx"
git commit -m "feat(student): add security page with password and 2FA"
```

---

### Task 2: Link the page from the dashboard

**Files:**
- Modify: `src/components/app-sidebar.tsx:32-48` (`studentNavigation`)
- Modify: `src/components/dashboard-header.tsx:21-33` (`routeLabels`)

**Interfaces:**
- Consumes: the existing `/dashboard/security` route from Task 1.
- Produces: a `Security` sidebar item and a `Security` breadcrumb label; no exported APIs change.

- [ ] **Step 1: Add the sidebar item**

In `src/components/app-sidebar.tsx`, inside `studentNavigation`, after the `Transactions` item and before the closing `],` of `items`, add:

```tsx
      {
        title: "Security",
        url: "/dashboard/security",
        icon: ShieldCheck,
      },
```

`ShieldCheck` is already imported and already used by the Data Protection legal item, so no import change is needed. Leave `legalNavigation` and the `mt-auto` wrapper untouched.

- [ ] **Step 2: Add the breadcrumb label**

In `src/components/dashboard-header.tsx`, add one entry to `routeLabels`:

```tsx
  security: "Security",
```

Place it next to the other account labels (after `settings: "Settings",`).

- [ ] **Step 3: Lint the touched files**

Run: `npx eslint src/components/app-sidebar.tsx src/components/dashboard-header.tsx`
Expected: exit 0, no output.

- [ ] **Step 4: Type-check the project**

Run: `npx tsc --noEmit`
Expected: exit 0, no errors.

- [ ] **Step 5: Verify desktop navigation and breadcrumb**

With `npm run dev` running:

- `Security` appears under the `Menu` group after `Transactions`.
- Visiting `/dashboard/security` highlights the item.
- The breadcrumb reads `Dashboard / Security`.

- [ ] **Step 6: Verify mobile navigation and layout**

At a viewport ≤ 768px wide:

- Open the sidebar sheet, tap `Security`; the page opens and the sheet closes.
- Confirm no horizontal scroll on `/dashboard/security` at a 375px-wide viewport.

- [ ] **Step 7: Commit**

```bash
git add src/components/app-sidebar.tsx src/components/dashboard-header.tsx
git commit -m "feat(student): link security page in dashboard navigation"
```

---

### Task 3: End-to-end verification

**Files:** none (verification only).

**Interfaces:**
- Consumes: the page from Task 1 and navigation from Task 2.
- Produces: confirmation that the flows work; fix in place and commit if anything fails.

- [ ] **Step 1: Verify the email/password change flow**

As an email/password student on `/dashboard/security`:

- Enter the current password and a new password; save.
- Expected: success toast, form clears.
- Sign out and back in with the new password; expected: success.
- Sign out. Try the old password; expected: rejected.

- [ ] **Step 2: Verify the OAuth-only set-password path**

As a student who only signed up with Google or GitHub (no `credential` account):

- Expected: the first card reads `Set password` and does not show a current-password field.
- Submit it.
- Expected: a reset-password email is sent. Complete the reset, return to `/dashboard/security`, and confirm the first card now reads `Change password` and the `Two-factor authentication` card is visible.

- [ ] **Step 3: Verify 2FA backup codes**

With a password-backed student:

- Click `Enable two-factor`; enter the current password.
- Expected: backup codes are shown once. Copy or download them.
- Continue; expected: `/auth/two-factor?totpURI=…` shows a QR code. Stop here until Step 4.

- [ ] **Step 4: Verify TOTP verification**

- Scan the QR with an authenticator app, enter the current 6-digit code, submit.
- Expected: success toast and redirect to `/dashboard`.

- [ ] **Step 5: Verify enabled state and sign-in challenge**

- Open `/dashboard/security` again; expected: the 2FA card's action reads `Disable two-factor`.
- Sign out and sign in again; expected: a second-factor step is required.

- [ ] **Step 6: Verify 2FA disable**

- On `/dashboard/security`, click `Disable two-factor`; enter the current password.
- Expected: success toast and the card action returns to `Enable two-factor` without a hard reload.

- [ ] **Step 7: Verify sign-in after disabling**

- Sign out and back in; expected: no second-factor step.

- [ ] **Step 8: Verify signed-out access**

- Signed out, open `/dashboard/security`; expected: redirect to `/auth/sign-in`.

- [ ] **Step 9: Verify admin access and absent passkeys**

- Signed in as an admin, open `/dashboard/security`; expected: redirect to `/admin`.
- On the student page, confirm no passkeys card appears.

- [ ] **Step 10: Run the project checks**

Run each, expected exit 0:

```bash
npm run lint
npm test
npx tsc --noEmit
```

Optionally run `npm run build` if the local environment is configured; if it is skipped, say so in the final report.

- [ ] **Step 11: Commit fixes only if verification changed code**

```bash
git status --short
```

Expected: clean. If a verification step required a fix, commit that fix with a focused message (for example `fix(student): keep 2FA card state in sync`) and re-run the relevant verification step.
