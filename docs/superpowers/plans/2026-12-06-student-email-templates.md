# Student Email Templates Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the five student transactional emails on one shared, brand-native layout, and make the "Ready" email double as the pickup claim pass.

**Architecture:** A new `src/components/emails/email-layout.tsx` owns the card, accent bar, wordmark, footer, button, detail rows, and notices. Each template becomes content plus props. The accent bar carries status colour, so the document-status pill is dropped. `email.ts` formats the booked appointment for display and passes it to the Ready email.

**Tech Stack:** Next.js 16, React 19, `@react-email/components` ^1.0.10 (Tailwind component, v3 underneath), `@react-email/render` ^2.0.4, Vitest, `date-fns` / `formatDateOnly` from `@/lib/appointment-rules`.

**Spec:** `docs/superpowers/specs/2026-12-06-student-email-templates-design.md`

## Global Constraints

- Hex colours only. No CSS variables, no `oklch()`, no images, no web fonts. Font stack is
  `Inter, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`.
- Palette, verbatim: page `#f5f5f4`, surface `#ffffff`, ink `#1c1917`, body `#57534e`,
  muted `#78716c`, hairline `#e7e5e4`, panel `#fafaf9`, brand `#ca3500`, success `#15803d`,
  danger `#b91c1c`, danger panel `#fef2f2`, danger border `#fecaca`.
- Type scale, verbatim: wordmark 11px/600, heading 22px/600 with `letter-spacing: -0.02em`,
  body 15px/400 line-height 1.6, meta 11px, code 32px/600 `letter-spacing: .14em` tabular,
  button 14px/600 padding 12px 22px radius 6px, footer 11px line-height 1.65.
- Card: `max-w-[600px] w-full`, radius 10px, 1px hairline border. Page padding `py-10 px-3`.
- Keep every existing export name and prop name. Keep every sentence the tests assert on.
- Copy rules: sentence case for headings and button labels (this changes the document-status
  headings and the booking CTA), no all-caps labels, no emoji, name is
  `OneClickCredentials`, footer is `OneClickCredentials · Caloocan, Philippines`.
- Do not change subjects, send logic, or `src/lib/auth.ts`.
- Use typographic apostrophes (`’`) in new copy; React escapes straight `'` to `&#x27;` in output.
- Verification for every task: `npm test`, `npm run lint`, `npx tsc --noEmit`.

## Review Focus

1. **Outlook desktop renders tables, not flexbox.** The wordmark/status row must be a table, so no
   part of the layout may emit `display:flex`.
2. **A very long link.** The reset and delete URLs can be long; the URL line must break instead of
   stretching the card.
3. **Unknown OTP `type`.** The union has five members but callers are JS at runtime. An unexpected
   value must still render a sensible heading, label, and ignore line.
4. **Unknown `timeSlot`.** Anything other than `AM`/`PM` must fall back to the raw value rather than
   render the wrong session or an empty label.
5. **Escaping.** Student names and decline reasons may contain `&`, `<`, apostrophes, or commas;
   they must be escaped, not break markup.

---

### Task 1: Shared email layout primitives

**Files:**
- Create: `src/components/emails/email-layout.tsx`
- Create: `src/components/emails/email-layout.test.tsx`
- Modify: `vitest.config.ts:12`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `type EmailTone = "brand" | "success" | "danger"`
  - `EMAIL_COLORS: Record<"page" | "surface" | "ink" | "body" | "muted" | "hairline" | "panel" | "brand" | "success" | "danger" | "dangerPanel" | "dangerBorder", string>`
  - `EmailLayout(props: { preview: string; tone?: EmailTone; statusLabel?: string; footerNote?: string; children: React.ReactNode })`
  - `EmailHeading({ children })`, `EmailParagraph({ children })`
  - `EmailButton({ href, tone?: "brand" | "danger", children })`
  - `EmailDetails({ items: { label: string; value: React.ReactNode }[] })`
  - `EmailNotice({ title?: string, tone?: "danger" | "neutral", children })`
  - `EmailMeta({ children, url?: string })`

- [ ] **Step 1: Allow `.tsx` test files**

In `vitest.config.ts`, change `include: ["src/**/*.test.ts"]` to
`include: ["src/**/*.test.ts", "src/**/*.test.tsx"]`.

- [ ] **Step 2: Write the failing test**

`src/components/emails/email-layout.test.tsx`:

```tsx
import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";
import {
  EmailButton,
  EmailDetails,
  EmailLayout,
  EmailNotice,
} from "./email-layout";

describe("EmailLayout", () => {
  it("renders the preview, wordmark, footer, and tone bar", async () => {
    const html = await render(
      <EmailLayout preview="Ready for pickup" tone="success">
        <p>Body copy</p>
      </EmailLayout>,
    );
    expect(html).toContain("Ready for pickup");
    expect(html).toContain("OneClickCredentials");
    expect(html).toContain("Caloocan, Philippines");
    expect(html).toContain("#15803d");
    expect(html).toContain("Body copy");
  });

  it("renders an optional status pill and footer note", async () => {
    const html = await render(
      <EmailLayout
        preview="Verification approved"
        tone="success"
        statusLabel="Verified"
        footerNote="Show this email at the counter."
      >
        <p>Body</p>
      </EmailLayout>,
    );
    expect(html).toContain("Verified");
    expect(html).toContain("Show this email at the counter.");
  });

  it("uses table layout for the wordmark row", async () => {
    const html = await render(
      <EmailLayout preview="x" statusLabel="Verified">
        <p>Body</p>
      </EmailLayout>,
    );
    expect(html).not.toContain("display:flex");
  });
});

describe("EmailButton", () => {
  it("renders the href and label with the brand colour", async () => {
    const html = await render(
      <EmailButton href="https://example.com/a">View pickup details</EmailButton>,
    );
    expect(html).toContain('href="https://example.com/a"');
    expect(html).toContain("View pickup details");
    expect(html).toContain("#ca3500");
  });

  it("uses the danger colour when told to", async () => {
    const html = await render(
      <EmailButton href="https://example.com/d" tone="danger">
        Delete account
      </EmailButton>,
    );
    expect(html).toContain("#b91c1c");
  });
});

describe("EmailDetails", () => {
  it("renders labels and values in order", async () => {
    const html = await render(
      <EmailDetails
        items={[
          { label: "Reference", value: "OCC-2026-0042" },
          { label: "Status", value: "Ready for pickup" },
        ]}
      />,
    );
    expect(html.indexOf("Reference")).toBeLessThan(html.indexOf("Status"));
    expect(html).toContain("OCC-2026-0042");
  });

  it("escapes markup in values", async () => {
    const html = await render(
      <EmailDetails items={[{ label: "Name", value: "Dela Cruz <Jr.>" }]} />,
    );
    expect(html).toContain("&lt;Jr.&gt;");
    expect(html).not.toContain("<Jr.>");
  });
});

describe("EmailNotice", () => {
  it("renders a titled danger notice", async () => {
    const html = await render(
      <EmailNotice title="Reason">Missing clearance</EmailNotice>,
    );
    expect(html).toContain("Reason");
    expect(html).toContain("Missing clearance");
    expect(html).toContain("#fef2f2");
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `npx vitest run src/components/emails/email-layout.test.tsx`
Expected: FAIL — cannot resolve `./email-layout`.

- [ ] **Step 4: Implement `email-layout.tsx`**

Export `EMAIL_COLORS` with the Global Constraints palette. `EmailLayout` renders, in order:
`Html` → `Head` → `Preview` → `Tailwind` → `Body` (`bg-[#f5f5f4] m-0 px-3 py-10`) → `Container`
(`bg-[#ffffff] border border-solid border-[#e7e5e4] rounded-[10px] max-w-[600px] mx-auto overflow-hidden`)
containing:

1. The tone bar: `<Hr style={{ borderTop: \`3px solid ${barColor[tone]}\`, margin: 0, borderRadius: "10px 10px 0 0" }} />`.
2. A `Section` with `px-7 pt-7 pb-6`. Its first child is a `Row`: left `Column` holds the wordmark
   `Text` (`text-[11px] font-semibold text-[#1c1917] m-0`) with a 9×9 inline-block brand square
   (`borderRadius: 2`, `marginRight: 7`, `verticalAlign: "middle"`); the right `Column` renders the
   `statusLabel` pill only when provided, as a `Text` (`inline-block text-[10px] font-semibold
   px-2 py-[2px] rounded-full m-0`) tinted by `tone`.
3. `{children}`.
4. The footer `Section` (`bg-[#fafaf9] px-7 py-5`, `borderTop: "1px solid #e7e5e4"`) with optional
   `footerNote`, then `OneClickCredentials · Caloocan, Philippines`, then
   `© 2026 OneClickCredentials`, all `text-[11px] leading-[1.65] text-[#78716c] m-0`.

`EmailHeading` is a `Text` with `text-[22px] font-semibold tracking-[-0.02em] leading-[1.3] text-[#1c1917] mt-5 mb-0`.
`EmailParagraph` is a `Text` with `text-[15px] leading-[1.6] text-[#57534e] mt-2 mb-0`.
`EmailMeta` is a `Section` (`mt-5 pt-4`, `borderTop: "1px solid #e7e5e4"`) wrapping one `Text` with
`text-[11px] leading-[1.65] text-[#78716c] m-0`. When a `url` prop is passed, render a second `Text`
under it with `text-[11px] leading-[1.5] text-[#78716c] m-0 break-all` containing the URL.
`EmailDetails` is a `Section` (`mt-5`, top border) mapping items to a `Section` row (`py-2.5`, bottom
border on all but the last) with a label `Text` (`text-[11px] text-[#78716c] m-0 mb-0.5`) and a value
`Text` (`text-[14px] leading-[1.5] text-[#1c1917] m-0`).
`EmailNotice` is a `Section` (`mt-5 px-4 py-3.5 rounded-[8px]`, `border: "1px solid …"`) with an
optional title `Text` (`text-[12px] font-semibold mb-1 m-0`) and a body `Text`
(`text-[13px] leading-[1.55] m-0`). `danger` uses `#fef2f2` / `#fecaca` / `#b91c1c`; `neutral` uses
`#fafaf9` / `#e7e5e4` / `#57534e`.

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run src/components/emails/email-layout.test.tsx`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add vitest.config.ts src/components/emails/email-layout.tsx src/components/emails/email-layout.test.tsx
git commit -m "feat: add shared email layout primitives"
```

---

### Task 2: Sign-in code email

**Files:**
- Modify: `src/components/emails/otp-verification.tsx`
- Create: `src/components/emails/otp-verification.test.tsx`

**Interfaces:**
- Consumes: `EmailLayout`, `EmailHeading`, `EmailParagraph`, `EmailMeta` from Task 1.
- Produces: unchanged default export `OTPVerificationEmail({ username, otp, type })`.

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";
import OTPVerificationEmail from "./otp-verification";

const cases = [
  { type: "sign-in", heading: "Your Sign-In Code", label: "Sign-in code" },
  { type: "email-verification", heading: "Verify Your Email Address", label: "Verification code" },
  { type: "forget-password", heading: "Password Reset Code", label: "Reset code" },
  { type: "two-factor", heading: "Two-Factor Authentication Code", label: "Authentication code" },
  { type: "change-email", heading: "Email Change Verification Code", label: "Confirmation code" },
] as const;

describe("OTPVerificationEmail", () => {
  it.each(cases)("renders $type with its own label", async ({ type, heading, label }) => {
    const html = await render(
      OTPVerificationEmail({ username: "Jules", otp: "482913", type }),
    );
    expect(html).toContain(heading);
    expect(html).toContain(label);
    expect(html).toContain("482913");
    expect(html).toContain("Expires in 5 minutes.");
  });

  it("keeps the type-specific ignore sentence", async () => {
    const html = await render(
      OTPVerificationEmail({ username: "Jules", otp: "482913", type: "forget-password" }),
    );
    expect(html).toContain("request a password reset");
    expect(html).toContain("you can safely ignore this email.");
  });

  it("does not render the old clock emoji", async () => {
    const html = await render(
      OTPVerificationEmail({ username: "Jules", otp: "482913", type: "sign-in" }),
    );
    expect(html).not.toContain("⏱");
  });

  it("renders a sensible fallback for an unknown type", async () => {
    const html = await render(
      OTPVerificationEmail({
        username: "Jules",
        otp: "482913",
        type: "magic-link" as never,
      }),
    );
    expect(html).toContain("Verification Code");
    expect(html).toContain("Verification code");
    expect(html).not.toContain("undefined");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/components/emails/otp-verification.test.tsx`
Expected: FAIL — "Sign-in code" not found, or the emoji assertion fails.

- [ ] **Step 3: Rewrite the template**

Keep `getTitle`, `getMessage`, `getIgnoreText` and their default branches untouched. Add
`getCodeLabel(type: OTPType): string` returning the five labels above and `"Verification code"` by
default. Replace the body with:

```tsx
<EmailLayout preview={title}>
  <EmailHeading>{title}</EmailHeading>
  <EmailParagraph>{message}</EmailParagraph>
  <Section className="bg-[#fafaf9] border border-solid border-[#e7e5e4] rounded-[8px] px-4 py-4 mt-5 text-center">
    <Text className="text-[11px] text-[#78716c] m-0 mb-1">{getCodeLabel(type)}</Text>
    <Text
      className="text-[32px] font-semibold tracking-[0.14em] text-[#1c1917] m-0"
      style={{ fontVariantNumeric: "tabular-nums" }}
    >
      {otp}
    </Text>
  </Section>
  <EmailMeta>
    Expires in 5 minutes.
    <br />
    {ignoreText}
  </EmailMeta>
</EmailLayout>
```

Drop the now-unused imports (`Container`, `Heading`, `Hr`, `Preview` come from the layout). The
`otp` value renders as-is; do not insert spaces into it.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/components/emails/otp-verification.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/emails/otp-verification.tsx src/components/emails/otp-verification.test.tsx
git commit -m "feat: rebuild sign-in code email on shared layout"
```

---

### Task 3: Password reset and delete account emails

**Files:**
- Modify: `src/components/emails/password-reset.tsx`
- Modify: `src/components/emails/delete-account.tsx`
- Create: `src/components/emails/account-emails.test.tsx`

**Interfaces:**
- Consumes: Task 1 primitives.
- Produces: unchanged default exports
  `ForgotPasswordEmail({ userEmail, username, resetUrl })` and
  `DeleteAccountEmail({ userEmail, username, deleteUrl })`.

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";
import ForgotPasswordEmail from "./password-reset";
import DeleteAccountEmail from "./delete-account";

describe("ForgotPasswordEmail", () => {
  it("renders the button, the link fallback, and the expiry", async () => {
    const html = await render(
      ForgotPasswordEmail({
        username: "Jules",
        userEmail: "jules@email.com",
        resetUrl: "https://oneclickapp.online/auth/reset?token=abc",
      }),
    );
    expect(html).toContain("Reset your password");
    expect(html).toContain("jules@email.com");
    expect(html).toContain("https://oneclickapp.online/auth/reset?token=abc");
    expect(html).toContain("break-all");
    expect(html).toContain("This link expires in 24 hours for your security.");
    expect(html).toContain("#ca3500");
  });
});

describe("DeleteAccountEmail", () => {
  it("renders the danger tone, the consequence notice, and the deadline", async () => {
    const html = await render(
      DeleteAccountEmail({
        username: "Jules",
        userEmail: "jules@email.com",
        deleteUrl: "https://oneclickapp.online/auth/delete?token=abc",
      }),
    );
    expect(html).toContain("Delete account");
    expect(html).toContain("undone");
    expect(html).toContain("This link expires in 24 hours for your security.");
    expect(html).toContain("https://oneclickapp.online/auth/delete?token=abc");
    expect(html).toContain("#b91c1c");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/components/emails/account-emails.test.tsx`
Expected: FAIL — heading casing and notice text are not present yet.

- [ ] **Step 3: Rewrite both templates**

Password reset: `EmailLayout` with `preview="Reset your password"`, then `EmailHeading` "Reset your
password", `EmailParagraph` "Hi {username}, we received a request to reset the password for your
account associated with **{userEmail}**." (the address in `<strong>`), a second paragraph "If you
didn’t request this, you can safely ignore this email.", `EmailButton` "Reset password" with
`href={resetUrl}`, and one `EmailMeta` with `url={resetUrl}` holding:

```
This link expires in 24 hours for your security.
<br />
Having trouble? Paste this link into your browser:
```

Delete account: `EmailLayout` with `preview="Delete Account"` and `tone="danger"`, `EmailHeading`
"Delete account", paragraph "Hi {username}, we received a request to permanently delete the account
associated with **{userEmail}**.", `EmailNotice` with `title="This can’t be undone"` and body
"Deleting your account removes your requests, documents, and history permanently.",
`EmailButton` "Delete account" with `tone="danger"` and `href={deleteUrl}`, then one `EmailMeta`
with `url={deleteUrl}` holding the expiry sentence and the ignore sentence on two lines.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/components/emails/account-emails.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/emails/password-reset.tsx src/components/emails/delete-account.tsx src/components/emails/account-emails.test.tsx
git commit -m "feat: rebuild password reset and delete account emails"
```

---

### Task 4: Document request status email with claim pass

**Files:**
- Modify: `src/components/emails/document-request-status.tsx`
- Create: `src/components/emails/document-request-status.test.tsx`

**Interfaces:**
- Consumes: Task 1 primitives.
- Produces: default export
  `DocumentRequestStatusEmail(props: { studentName: string; documentNames: string[]; referenceNumber: string; status: string; declineReason?: string | null; actionUrl: string; appointment?: { dateLabel: string; sessionLabel: string } | null })`.
  Task 6 relies on the `appointment` prop name and its two string fields.

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";
import DocumentRequestStatusEmail from "./document-request-status";

const base = {
  studentName: "Juan Dela Cruz",
  documentNames: ["Transcript of Records"],
  referenceNumber: "OCC-2026-0042",
  actionUrl: "https://oneclickapp.online/dashboard/transactions",
};

describe("DocumentRequestStatusEmail", () => {
  it("turns Ready with a booking into a claim pass", async () => {
    const html = await render(
      DocumentRequestStatusEmail({
        ...base,
        status: "Ready",
        appointment: {
          dateLabel: "Saturday, December 12, 2026",
          sessionLabel: "AM Session (8:00 - 12:00)",
        },
      }),
    );
    expect(html).toContain("Ready for pickup");
    expect(html).toContain("Saturday, December 12, 2026");
    expect(html).toContain("AM Session (8:00 - 12:00)");
    expect(html).toContain("Bring a valid ID. Collect within 30 days of this email.");
    expect(html).toContain("Show this email at the registrar counter.");
    expect(html).toContain("View pickup details");
  });

  it("falls back to the booking prompt when Ready has no appointment", async () => {
    const html = await render(
      DocumentRequestStatusEmail({
        ...base,
        status: "Ready",
        actionUrl: "https://oneclickapp.online/dashboard/applications/req_1?step=appointment",
        appointment: null,
      }),
    );
    expect(html).toContain("Book pickup appointment");
    expect(html).toContain("step=appointment");
    expect(html).not.toContain("Bring a valid ID");
  });

  it("shows the decline reason for a rejected request", async () => {
    const html = await render(
      DocumentRequestStatusEmail({
        ...base,
        status: "Rejected",
        declineReason: "Missing clearance",
      }),
    );
    expect(html).toContain("Application rejected");
    expect(html).toContain("Missing clearance");
    expect(html).toContain("#b91c1c");
  });

  it("renders every document and survives a missing reason", async () => {
    const html = await render(
      DocumentRequestStatusEmail({
        ...base,
        documentNames: ["Transcript of Records", "Good Moral Certificate"],
        status: "Rejected",
        declineReason: null,
      }),
    );
    expect(html).toContain("Transcript of Records");
    expect(html).toContain("Good Moral Certificate");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/components/emails/document-request-status.test.tsx`
Expected: FAIL — `appointment` is not a known prop and the claim-pass copy is absent.

- [ ] **Step 3: Rewrite the template**

Extend `getStatusCopy(status, documentNames, appointment)` with the `appointment` argument. Keep
every body sentence; move the headings and CTA labels to sentence case. For Ready with an
appointment use:

- preview: `` `Your ${itemLabel} is ready for pickup` `` (or "are" for plural)
- heading: `"Ready for pickup"`
- body: `` `Your ${itemLabel} ${count === 1 ? "is" : "are"} ready for pickup on ${appointment.dateLabel}, ${appointment.sessionLabel}.` ``
- ctaLabel: `"View pickup details"`

For the other statuses the headings and labels are exactly: `Processing` → "Application being
processed" / "View application status"; `Completed` → "Application completed" / "View my
applications"; `Rejected` → "Application rejected" / "View my applications"; default →
"Application update" / "View my applications"; Ready without an appointment → "Ready for pickup" /
"Book pickup appointment".

Tone mapping: `Ready` and `Completed` → `"success"`, `Rejected` → `"danger"`, everything else →
`"brand"`. Render `EmailLayout` with that tone, `preview={copy.preview}`, and
`footerNote` set to `"Show this email at the registrar counter."` only for Ready with an appointment.

Body: `EmailHeading` with `copy.heading`, `EmailParagraph` with `copy.body`, then `EmailDetails`
with items in this order — `Reference` (`referenceNumber`); `Date` and `Session` only when
`appointment` exists; `Documents` (names joined with `<br />`); `Status` (`status`). For `Rejected`
with a `declineReason`, add `EmailNotice` `title="Reason"` and the reason as body. Then
`EmailButton` with `href={actionUrl}` and `copy.ctaLabel`.

For Ready with an appointment, add `EmailNotice` with `tone="neutral"` and body "Bring a valid ID.
Collect within 30 days of this email." after the details.

- [ ] **Step 4: Update the three casing assertions in `src/lib/email.test.ts`**

In the `it.each` table: `expectedText` for `Processing` becomes `"Application being processed"`,
for `Ready` becomes `"Book pickup appointment"`, and for `Completed` becomes
`"Application completed"`.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run src/components/emails/document-request-status.test.tsx src/lib/email.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/emails/document-request-status.tsx src/components/emails/document-request-status.test.tsx src/lib/email.test.ts
git commit -m "feat: make the ready email a pickup claim pass"
```
```

---

### Task 5: Notification update email

**Files:**
- Modify: `src/components/emails/notification-update.tsx`
- Create: `src/components/emails/notification-update.test.tsx`

**Interfaces:**
- Consumes: Task 1 primitives.
- Produces: unchanged exports `NotificationTone`, `NotificationEmailDetail`,
  `NotificationUpdateEmailProps`, and the default component.

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";
import NotificationUpdateEmail from "./notification-update";

const base = {
  studentName: "Maria Santos",
  title: "Verification approved",
  message: "Your profile has been verified.",
  actionUrl: "https://oneclickapp.online/dashboard/applications/new",
};

describe("NotificationUpdateEmail", () => {
  it("renders the success bar, pill, details, and CTA", async () => {
    const html = await render(
      NotificationUpdateEmail({
        ...base,
        tone: "success",
        badgeText: "Verified",
        details: [{ label: "Student no.", value: "2024-0001" }],
        actionLabel: "Start an application",
      }),
    );
    expect(html).toContain("#15803d");
    expect(html).toContain("Verified");
    expect(html).toContain("2024-0001");
    expect(html).toContain("Start an application");
  });

  it("renders a reason notice for danger tone", async () => {
    const html = await render(
      NotificationUpdateEmail({
        ...base,
        title: "Payment failed",
        tone: "danger",
        reason: "Card declined",
      }),
    );
    expect(html).toContain("#b91c1c");
    expect(html).toContain("Card declined");
  });

  it("defaults the CTA label and tone", async () => {
    const html = await render(NotificationUpdateEmail(base));
    expect(html).toContain("Open Dashboard");
    expect(html).toContain("#ca3500");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/components/emails/notification-update.test.tsx`
Expected: FAIL — the success colour and the reason notice are not rendered yet.

- [ ] **Step 3: Rewrite the template**

Map `tone` to `EmailTone`: `info` → `"brand"`, `success` → `"success"`, `danger` → `"danger"`.
Render `EmailLayout` with `preview={title}`, that tone, and `statusLabel={badgeText}` (pill renders
only when provided). Then `EmailHeading` with `title`, `EmailParagraph` "Hi {studentName},", a
second paragraph with `message`, `EmailDetails` from `details` when non-empty, and for `reason` an
`EmailNotice` with `title="Reason"`. Finish with `EmailButton` `href={actionUrl}` and
`actionLabel` (default `"Open Dashboard"`).

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/components/emails/notification-update.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/emails/notification-update.tsx src/components/emails/notification-update.test.tsx
git commit -m "feat: rebuild notification email on shared layout"
```

---

### Task 6: Pass the booked appointment into the Ready email

**Files:**
- Modify: `src/lib/email.ts:22-30,155-181`
- Modify: `src/lib/email.test.ts`
- Modify: `src/app/(admin)/admin/requests/actions.ts:63-76,129-141`
- Modify: `src/app/(admin)/admin/requests/actions.test.ts:87-94,200-208`

**Interfaces:**
- Consumes: Task 4's `appointment: { dateLabel: string; sessionLabel: string } | null` prop.
- Produces: `DocumentRequestEmailInput` gains
  `appointment?: { date: Date | string; timeSlot: string } | null`.
  `sendDocumentRequestStatusEmail` accepts and forwards it.

- [ ] **Step 1: Write the failing tests**

In `src/lib/email.test.ts`, inside `describe("sendDocumentRequestStatusEmail")`, add:

```ts
it("turns Ready with an appointment into a claim pass", async () => {
  sendMock.mockResolvedValue({ data: { id: "email_ready" }, error: null });

  await sendDocumentRequestStatusEmail({
    to: "student@example.com",
    studentName: "Juan Dela Cruz",
    requestId: "req_1",
    documentNames: ["Transcript of Records"],
    referenceNumber: "OCC-2026-0042",
    status: "Ready",
    appointment: { date: "2026-12-12", timeSlot: "AM" },
  });

  const payload = sendMock.mock.calls[0][0];
  const html = await render(payload.react);
  expect(html).toContain("Saturday, December 12, 2026");
  expect(html).toContain("AM Session (8:00 - 12:00)");
  expect(html).toContain("https://oneclickapp.online/dashboard/transactions");
  expect(html).not.toContain("?step=appointment");
});

it("falls back to the booking link when no appointment exists", async () => {
  sendMock.mockResolvedValue({ data: { id: "email_book" }, error: null });

  await sendDocumentRequestStatusEmail({
    to: "student@example.com",
    studentName: "Juan Dela Cruz",
    requestId: "req_1",
    documentNames: ["Transcript of Records"],
    referenceNumber: "OCC-2026-0042",
    status: "Ready",
    appointment: null,
  });

  const html = await render(sendMock.mock.calls[0][0].react);
  expect(html).toContain("step=appointment");
});

it("falls back to the raw slot label for an unknown session", async () => {
  sendMock.mockResolvedValue({ data: { id: "email_slot" }, error: null });

  await sendDocumentRequestStatusEmail({
    to: "student@example.com",
    studentName: "Juan Dela Cruz",
    requestId: "req_1",
    documentNames: ["Transcript of Records"],
    referenceNumber: "OCC-2026-0042",
    status: "Ready",
    appointment: { date: "2026-12-12", timeSlot: "Evening" },
  });

  const html = await render(sendMock.mock.calls[0][0].react);
  expect(html).toContain("Evening");
  expect(html).not.toContain("PM Session (1:00 - 5:00)");
});
```

In `src/app/(admin)/admin/requests/actions.test.ts`, add to `describe("updateRequestStatus")`:

```ts
it("forwards the booked appointment to the email", async () => {
  findUniqueMock.mockResolvedValue({
    ...baseRequest,
    appointment: { date: new Date("2026-12-12T00:00:00.000Z"), timeSlot: "PM" },
  });
  transactionMock.mockResolvedValue([{}, {}]);

  await updateRequestStatus("req_1", "Ready");

  expect(sendDocumentRequestStatusEmailMock).toHaveBeenCalledWith(
    expect.objectContaining({
      appointment: { date: new Date("2026-12-12T00:00:00.000Z"), timeSlot: "PM" },
    }),
  );
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/lib/email.test.ts src/app/\\(admin\\)/admin/requests/actions.test.ts`
Expected: FAIL — the date label is missing and `appointment` is not forwarded.

- [ ] **Step 3: Implement the pass-through**

In `src/lib/email.ts`:

```ts
import { formatDateOnly } from "@/lib/appointment-rules";

export interface DocumentRequestEmailInput {
  // …existing fields…
  appointment?: { date: Date | string; timeSlot: string } | null;
}

function getSessionLabel(timeSlot: string): string {
  if (timeSlot === "AM") return "AM Session (8:00 - 12:00)";
  if (timeSlot === "PM") return "PM Session (1:00 - 5:00)";
  return timeSlot;
}
```

In `sendDocumentRequestStatusEmail`, build:

```ts
const appointment = input.appointment
  ? {
      dateLabel: formatDateOnly(input.appointment.date, {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      }),
      sessionLabel: getSessionLabel(input.appointment.timeSlot),
    }
  : null;

const actionPath =
  status === "Ready" && !appointment
    ? `/dashboard/applications/${encodeURIComponent(requestId)}?step=appointment`
    : "/dashboard/transactions";
```

and pass `appointment` to the template.

In `src/app/(admin)/admin/requests/actions.ts`, add to the `findUnique` include:

```ts
appointment: { select: { date: true, timeSlot: true } },
```

and to the `sendDocumentRequestStatusEmail` call:

```ts
appointment: request.appointment
  ? { date: request.appointment.date, timeSlot: request.appointment.timeSlot }
  : null,
```

- [ ] **Step 4: Update the two exact-object assertions**

In `src/app/(admin)/admin/requests/actions.test.ts`, add `appointment: null,` to the expected
objects at lines 87-94 and 200-208.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run src/lib/email.test.ts src/app/\\(admin\\)/admin/requests/actions.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/email.ts src/lib/email.test.ts "src/app/(admin)/admin/requests/actions.ts" "src/app/(admin)/admin/requests/actions.test.ts"
git commit -m "feat: send the booked pickup slot with the ready email"
```

---

### Task 7: Preview script and docs

**Files:**
- Create: `scripts/preview-emails.ts`
- Modify: `package.json:5-14`
- Modify: `.gitignore`
- Modify: `docs/email-notifications.md:14-32`

**Interfaces:**
- Consumes: all five default template exports from Tasks 2-5.
- Produces: `npm run email:preview` writing `.email-preview/*.html`.

- [ ] **Step 1: Add the script and ignore rule**

`scripts/preview-emails.ts` uses `createElement` (no JSX), imports `render` from
`@react-email/render`, `node:fs/promises`, and the five templates by relative path. It renders each
with representative data — including a Ready email with an appointment and one without — and writes
`.email-preview/<name>.html`, creating the directory with `mkdir(..., { recursive: true })`. Log the
path of each file written.

Add to `package.json` scripts: `"email:preview": "tsx scripts/preview-emails.ts"`.
Add `.email-preview/` to `.gitignore` (leave the existing `.superpowers*` line alone).

- [ ] **Step 2: Run it and check the output**

Run: `npm run email:preview`
Expected: six HTML files listed, no error. Open two in a browser and confirm the card renders at
600px and the copy matches the design.

- [ ] **Step 3: Update `docs/email-notifications.md`**

In the template table, replace the stale `documentName`, `quantity` props with `documentNames`,
`referenceNumber`, and `appointment`. In the trigger matrix, change the Document Requests CTA
destination to `/dashboard/transactions`, with a note that the booking link is used only when no
appointment exists yet.

- [ ] **Step 4: Run the full suite**

Run: `npm test && npm run lint && npx tsc --noEmit`
Expected: all pass, no warnings about unused imports in the rewritten templates.

- [ ] **Step 5: Commit**

```bash
git add scripts/preview-emails.ts package.json .gitignore docs/email-notifications.md
git commit -m "chore: add email preview script and update docs"
```
