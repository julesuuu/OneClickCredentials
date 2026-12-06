# Student Email Templates — Design

Date: 2026-12-06
Branch: `design/student-email-templates`
Mockup: `.superpowers/brainstorm/10467-1796525002/content/01-directions.html` (direction A, chosen)

## Intent

OneClickCredentials sends five transactional emails to students. They currently look like a
generic transactional template: grey page, white card with a shadow, blue buttons, centred body
text, a clock emoji in the sign-in code, and a "123 Business Street" footer. None of it matches
the product, whose accent is burnt orange `#ca3500` with Inter on white.

The goal is that a student opening any of these emails recognises it as OneClickCredentials before
reading a word, and can tell what happened and what to do next in one glance on a phone.

## Goals

- One visual system shared by all five templates, derived from the app's own tokens.
- Clear hierarchy: what happened, what it means, what to do.
- Email-client safe: hex colours only, no web fonts, no images required, readable with images off.
- No changes to any caller: every template keeps its current export, props, and rendered copy
  that tests assert on.

## Non-goals

- No new emails, no new triggers, no changes to `src/lib/email.ts` send logic or subjects.
- No dark-mode-specific styling. Apple Mail and Gmail may apply their own inversion; we accept that.
- No marketing or lifecycle campaigns.
- No images or logo files. The wordmark is text plus a small coloured square.

## Anti-goals

- Cream background with a serif display face and a terracotta accent. Our accent *is* terracotta,
  so the page stays neutral `#f5f5f4` and the type stays Inter.
- Identical rounded cards, the same soft shadow on everything, gradient washes, all-caps eyebrow
  labels, and numbered markers. None of these encode anything here.

## Constraints

- `@react-email/components` ^1.0.10 with the `Tailwind` component (Tailwind v3 underneath).
  Arbitrary values such as `bg-[#ca3500]` work; CSS variables and `oklch()` do not.
- `@react-email/render` is used by tests. Assertions are on text, not classes, so a redesign is
  safe as long as the same strings are rendered.
- Gmail clips messages over 102 KB; the new templates must stay far below that.
- Inter is not available in mail clients. The stack is
  `Inter, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`, which resolves to each
  platform's UI sans. That is deliberate: it looks native everywhere and never falls back to Times.

## Approaches considered

1. **Brand-native** (chosen). White card on a neutral page, a 3px accent bar at the top of the
   card, left-aligned Inter type, one orange action. Closest to the product, lowest risk across
   clients, and it scales to the status emails by letting the bar carry the status colour.
2. **Claim stub.** Letterhead double rule, perforated tear-off holding the code, mono reference
   number. Distinctive and tied to registrar paperwork, but the tear-off means nothing on a
   password reset, and it commits every email to a costume.
3. **Plain letter.** No card, no accent, just type. Very quiet and very robust, but it would read
   as under-designed next to the app and gives the status emails nowhere to put their colour.

Direction 1 was chosen. The memorable move is spent in one place: the accent bar that doubles as
the status signal.

## Design system

### Colour

| Token | Hex | Use |
|---|---|---|
| Page | `#f5f5f4` | Body background behind the card |
| Surface | `#ffffff` | Card |
| Ink | `#1c1917` | Headings, code, values |
| Body | `#57534e` | Paragraphs |
| Muted | `#78716c` | Labels, footer, expiry notes |
| Hairline | `#e7e5e4` | Rules, code panel border, detail row dividers |
| Panel | `#fafaf9` | Code panel and detail block fill |
| Brand | `#ca3500` | Accent bar, primary button (app `--primary`) |
| Brand hover | `#a52c00` | Button hover (app `--primary` dark) |
| Success | `#15803d` | Accent bar for `Ready`, `Completed` |
| Danger | `#b91c1c` | Accent bar, button, and notice for rejected / delete account |
| Danger panel | `#fef2f2` / `#fecaca` | Notice background / border |

Contrast check: body on white 7.0:1, muted 4.6:1, white on brand 5.2:1, white on danger 6.5:1.
All pass for their sizes.

### Type

Inter stack throughout, no serif. Sizes in px so mail clients do not scale unpredictably.

| Role | Size / weight | Notes |
|---|---|---|
| Wordmark | 11px / 600 | Preceded by a 9×9px brand square, 2px radius |
| Heading | 22px / 600 | `letter-spacing: -0.02em`, line-height 1.3, left aligned |
| Body | 15px / 400 | line-height 1.6 |
| Meta / label | 11px / 500 | muted |
| Code | 32px / 600 | `letter-spacing: .14em`, `font-variant-numeric: tabular-nums` |
| Button | 14px / 600 | padding 12px 22px, radius 6px |
| Footer | 11px / 400 | line-height 1.6, muted |

Everything is left aligned except the code itself, which is centred inside its panel because it is
a single token to transcribe.

### Layout

```
page #f5f5f4, padding 40px 16px
└── card 600px max, white, radius 10px, 1px hairline, no heavy shadow
    ├── accent bar 3px (tone colour)
    ├── padding 32px 28px
    │   ├── wordmark row ..................... OneClickCredentials
    │   ├── (optional status pill, right of wordmark)
    │   ├── heading .......................... what happened
    │   ├── paragraph ........................ what it means
    │   ├── (code panel | detail rows | notice)
    │   ├── (primary button, left aligned)
    │   ├── hairline
    │   └── meta note ........................ expiry / "you can ignore this"
    └── footer band #fafaf9, 1px top hairline, padding 18px 28px
        ├── context line ..................... why they got this
        └── OneClickCredentials · Caloocan, Philippines / © 2026
```

The card is `max-w-[600px] w-full` and the outer page padding drops to 12px under 480px so the
card runs edge to edge on phones.

### Shared components

New file `src/components/emails/email-layout.tsx`, exported from the same folder:

- `EmailLayout` — `Html`, `Head`, `Preview`, `Body`, page wrapper, card, accent bar, wordmark row,
  footer. Props: `preview: string`, `tone?: "brand" | "success" | "danger"`, `footerNote?: string`,
  `children: React.ReactNode`.
- `EmailButton` — `href`, `children`, `tone?: "brand" | "danger"`.
- `EmailDetails` — `items: { label: string; value: string }[]`, rendered as rows with hairline
  dividers and label above value (not `Label: value` on one line), so long values wrap cleanly.
- `EmailNotice` — `tone: "danger" | "neutral"`, `title?`, `children`, for rejection reasons,
  expiry warnings, and destructive-action warnings.

All five templates become short: content plus props, with structure handled by the layout. This is
the part that stops the set drifting apart again.

## Per-template notes

### 1. `otp-verification.tsx` (oldest, most sent)

Keep `username`, `otp`, `type` and all five copy variants. Replace the grey code box with the
panel, then the digits at 32px with wide tracking. Remove the ⏱️ emoji; the expiry becomes the
first line of the meta block, in the plain form "Expires in 5 minutes."

The per-type `getIgnoreText(type)` sentence stays exactly as it is, on the line below the expiry.
It is already correct per flow and replacing it with a generic "if you didn't try to sign in" would
be wrong on the reset, verification, 2FA, and change-email codes.

The panel label becomes type-specific, following the same switch pattern as `getTitle`:

| `type` | Panel label |
|---|---|
| `sign-in` | Sign-in code |
| `email-verification` | Verification code |
| `forget-password` | Reset code |
| `two-factor` | Authentication code |
| `change-email` | Confirmation code |

The OTP email carries no account address today, so that stays as-is.

### 2. `password-reset.tsx`

Keep `username`, `userEmail`, `resetUrl`. Left-aligned body, one orange `Reset password` button.
The expiry note and the "copy this URL" fallback move into the meta block below the hairline, with
the URL in 11px muted and `word-break: break-all`. The URL stays visible even if the button is
blocked.

### 3. `delete-account.tsx`

Keep `username`, `userEmail`, `deleteUrl`. `tone="danger"` drives the red bar and red button. The
24-hour warning becomes an `EmailNotice` with the title "This can't be undone" and the body
explaining that deleting the account removes the student's requests and history permanently. The
deadline itself is not lost: "This link expires in 24 hours." moves to the meta block under the
hairline, as in password reset. Same URL fallback as reset.

### 4. `document-request-status.tsx`

Keep every prop, plus one new optional prop:
`appointment?: { date: string; timeSlot: string } | null`.

Headings and CTA labels move to sentence case to match the rest of the set ("Ready for pickup",
"Application being processed", "Application completed", "Application rejected", "Book pickup
appointment", "View pickup details"). Bodies keep their wording. The three assertions in
`src/lib/email.test.ts` that pin the old casing move with them.

Map status to tone: `Processing` → brand, `Ready` and `Completed` → success, `Rejected` → danger,
anything else → brand. Drop the status pill: the heading already says "Ready for pickup" and the
bar now carries the colour, so the pill only repeated itself. The application summary becomes
`EmailDetails` (reference, documents, status) with the document names as a list inside the
documents row.

#### Ready is the claim pass

The appointment is the third step of the application flow, so a student who reaches **Ready** has
already booked. The email must not send them back to book again.

When `appointment` is present:

- Body: "Your Transcript of Records is ready for pickup on Saturday, 12 December 2026, AM session
  (8:00 – 12:00)."
- Rows: Reference, Date, Session, Documents, Status.
- Neutral notice: "Bring a valid ID. Collect within 30 days of this email." Both are existing
  promises in the terms of service, not new policy.
- CTA: **View pickup details** → `/dashboard/transactions`.
- The footer note becomes "Show this email at the registrar counter." That is what makes it usable
  as proof without printing anything.

When `appointment` is null — an admin can mark Ready while the appointment step is still open —
fall back to today's body and the **Book pickup appointment** CTA to
`/dashboard/applications/<id>?step=appointment`. The edge case stays handled instead of broken.

Dates are formatted on the server with the `date-fns` `format` helper already used in
`flow-data.ts`, so the template receives a display string and stays dumb.

### 5. `notification-update.tsx`

Keep every prop including `badgeText`, which stays as a small tinted pill next to the wordmark
because here it is real metadata the caller chooses ("Verified", "Paid", "Refunded"). `tone` maps
to the bar. `reason` becomes an `EmailNotice`. Details become `EmailDetails`. CTA keeps
`actionLabel` with the brand button.

## Plumbing changes

Small, and outside the templates themselves:

- `src/lib/email.ts`: `DocumentRequestEmailInput` gains
  `appointment?: { date: string; timeSlot: string } | null`. `sendDocumentRequestStatusEmail`
  formats the date and session for display and chooses the action path based on whether an
  appointment exists.
- `src/app/(admin)/admin/requests/actions.ts`: `updateRequestStatus` adds
  `appointment: { select: { date: true, timeSlot: true } }` to its `findUnique` include and passes
  it through. Today only the list query selects the appointment, which is why the Ready email
  cannot see the booking.
- `src/app/(student)/dashboard/appointments/actions.ts`: unchanged. The "Pickup booked"
  confirmation keeps its own email at booking time.
- No Prisma schema change.

## Copy changes

- Standardise the name to "OneClickCredentials" (the OTP footer currently says "OneClick Credentials").
- Remove "123 Business Street" — it is a placeholder, not a real address. Footer becomes
  "OneClickCredentials · Caloocan, Philippines". If you have a real postal address, it goes back
  in that line.
- Replace the OTP "⏱️ This code will expire in 5 minutes for security reasons." with
  "Expires in 5 minutes." The per-type ignore sentence stays on the line below it. The emoji is the
  single most dated thing in the set.
- Keep every other sentence as it is. Subjects are unchanged.
- Headings and button labels use sentence case throughout, which changes the document-status
  headings and the "Book pickup appointment" label.
- The Ready email gains "ready for pickup on <date>, <session>" and "Show this email at the
  registrar counter." when a booking exists.
- Preview text is unchanged where it exists, and added to the two templates that have none
  (password reset, delete account) using their heading: "Reset your password" and
  "Delete Account".

## Verification

1. `npm test` — existing assertions on rendered text keep passing.
2. `npm run lint` and `npx tsc --noEmit`.
3. Add `scripts/preview-emails.tsx` and an `email:preview` npm script that renders all five
   templates with sample data into `.email-preview/*.html` (gitignored). This is how we look at the
   real rendered output rather than a hand-built mockup. Cut this if you do not want the extra
   script.
4. Check each preview at 600px and at 320px wide, with images off (nothing depends on images),
   and with the button hidden (URL fallback still readable).
5. Add a test case to `src/lib/email.test.ts` for the Ready email with an appointment: asserts the
   formatted date, the session label, the `/dashboard/transactions` CTA, and that
   `?step=appointment` does **not** appear. Keep the existing no-appointment case asserting the
   booking CTA.
6. Update `docs/email-notifications.md`: its trigger matrix still says the Ready CTA goes to
   `/dashboard/appointments/new?requestId=...`, which no longer exists, and its template table
   still lists `documentName` / `quantity` props that the template does not have.

## Calls made during review

These came out of the builder check and are mine, not yours. Check them as you read:

1. **OTP meta line** is "Expires in 5 minutes." with the existing per-type ignore sentence kept
   below it. The combined sentence I first wrote would have said "if you didn't try to sign in" on
   a password-reset code.
2. **OTP panel label** becomes type-specific rather than a fixed "Sign-in code", because one
   template serves five flows.
3. **Delete account keeps its 24-hour deadline**, moved to the meta block, so the highest-risk
   email still tells the student how long they have.
4. **Preview text becomes required** in the shared layout, so reset and delete account gain a
   hidden inbox line they lacked. That is a small addition, not a change to existing copy.
5. **The Ready email is the claim pass, not a booking prompt.** Booking is already step 3 of the
   flow, so the CTA changes to "View pickup details" whenever an appointment exists, and the email
   shows the booked date and session. No separate pickup-pass template. If no appointment exists
   yet, it falls back to the booking CTA.

## Left to the builder

- Exact spacing values within the ranges above.
- Whether `EmailLayout` takes `children` or named slots.
- File order of the detail rows and the wording of the `EmailNotice` title for rejection reasons.
- The sample data in the preview script.
