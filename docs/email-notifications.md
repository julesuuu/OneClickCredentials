# Email Notifications

OneClickCredentials sends transactional email notifications via **Resend** and **React Email** whenever key status changes occur in the student workflow, alongside the existing in-app `Notification` records.

> Authentication emails (OTP verification, two-factor codes, password reset, and account deletion) continue to be handled in [src/lib/auth.ts](../src/lib/auth.ts).

## Architecture & Delivery Guarantees

- **Server-only mailer:** [src/lib/email.ts](../src/lib/email.ts) lazily initializes `Resend` when `RESEND_API_KEY` is configured and exposes `sendEmail`, `sendDocumentRequestStatusEmail`, `sendStudentNotificationEmail`, and `getAppUrl`.
- **After commit:** Request status updates wait for the mail service response after committing the change and in-app notice. Refunds and registrar appointment updates schedule email with Next.js `after`. Missing configuration, a provider error or a rejected send returns `{ sent: false, reason }` from `sendEmail` and leaves the committed change intact. Provider acceptance does not confirm inbox delivery.
- **Duplicate protection:** `updateRequestStatus` exits early without creating duplicate in-app notifications or emails if the request is already in the target status.
- **Admin UI feedback:** [RequestRecordDialog.tsx](../src/app/(admin)/admin/requests/RequestRecordDialog.tsx) reports whether the provider accepted or refused the message, the send was skipped, or acceptance is uncertain. An unchanged status sends no email. Acceptance does not guarantee inbox delivery. If warned, follow the [missed email procedure](notification-verification.md#registrar-procedure-for-a-missed-email) without repeating the record update.

## Email Templates

Templates live in `src/components/emails/` and use `@react-email/components` with Tailwind styling. All five student-facing templates share the primitives in [email-layout.tsx](../src/components/emails/email-layout.tsx): a 600px card, a 3px accent bar that carries the status tone, the wordmark, and the footer.

| Template | Purpose | Key Props |
|---|---|---|
| [otp-verification.tsx](../src/components/emails/otp-verification.tsx) | Sign-in, email verification, password reset, two-factor, and email change codes | `username`, `otp`, `type` |
| [password-reset.tsx](../src/components/emails/password-reset.tsx) | Password reset link | `username`, `userEmail`, `resetUrl` |
| [delete-account.tsx](../src/components/emails/delete-account.tsx) | Account deletion confirmation link | `username`, `userEmail`, `deleteUrl` |
| [document-request-status.tsx](../src/components/emails/document-request-status.tsx) | Document request lifecycle updates (`Processing`, `Ready`, `Completed`, `Rejected`) | `studentName`, `documentNames`, `referenceNumber`, `status`, `declineReason`, `appointment`, `actionUrl` |
| [notification-update.tsx](../src/components/emails/notification-update.tsx) | Request receipts, appointment updates, and payment updates | `studentName`, `title`, `message`, `tone`, `badgeText`, `details`, `reason`, `actionLabel`, `actionUrl` |

When a document request transitions to **`Ready`**, the email doubles as the pickup claim pass: it shows the booked date and session, reminds the student to bring a valid ID, and links to `/dashboard/transactions`. If no appointment has been booked yet, the same email falls back to the booking prompt and links to `/dashboard/requests/<id>?step=appointment`.

Render every template to HTML with `npm run email:preview`, which writes them to the git-ignored `.email-preview/` directory.

## Trigger Matrix

| Domain | Function & File | Events / Statuses | CTA Destination |
|---|---|---|---|
| **Request receipt** | `confirmRequest` calls [`saveConfirmation`](../src/lib/request-confirmation.ts) | Request received | `/dashboard/requests/<id>` |
| **Document requests** | `updateRequestStatus`, `rejectRequest` in [admin/requests/actions.ts](../src/app/(admin)/admin/requests/actions.ts) | `Processing`, `Ready`, `Completed`, `Rejected` | `/dashboard/transactions`, except `Ready` without a `Scheduled` appointment: `/dashboard/requests/<id>?step=appointment` |
| **Appointments** | `createAppointment` in [student appointments](../src/app/(student)/dashboard/appointments/actions.ts); `updateAppointmentStatus` in [admin appointments](../src/app/(admin)/admin/appointments/actions.ts) | Booked, `Completed`, `No-show`, admin cancellation | `/dashboard/transactions` |
| **Payments** | `confirmPaymentPaid`, `confirmPaymentFailed` in [src/lib/payments.ts](../src/lib/payments.ts); `adminMarkPaymentRefunded` in [admin/payments/actions.ts](../src/app/(admin)/admin/payments/actions.ts) | `Paid`, `Failed`, `Refunded` | `/dashboard/transactions` |

> Student verification isn’t wired up yet: `StudentProfile.isVerified` and `declineReason` exist, but no action sets them, so no verification email is sent.

## Environment Configuration

Configure the following variables in `.env.local` (see [.env.example](../.env.example)):

```env
RESEND_API_KEY="re_..."
EMAIL_SENDER_NAME="OneClickCredentials"
EMAIL_SENDER_ADDRESS="support@yourdomain.com"
EMAIL_DEFAULT_SENDER="support@yourdomain.com" # fallback if EMAIL_SENDER_ADDRESS is unset
EMAIL_TRANSACTIONAL_DOMAIN="notify.yourdomain.com" # optional, verify in Resend first
NEXT_PUBLIC_BASE_URL="http://localhost:3000"   # used for CTA links; falls back to BETTER_AUTH_URL
```

- With `EMAIL_TRANSACTIONAL_DOMAIN` configured, authentication messages use
  `auth@notify.yourdomain.com` and student notifications use `updates@notify.yourdomain.com`.
  Both set `Reply-To` to the support mailbox in `EMAIL_SENDER_ADDRESS` (or `EMAIL_DEFAULT_SENDER`).
- To switch back, clear `EMAIL_TRANSACTIONAL_DOMAIN` and redeploy. Both flows then send
  directly from the support mailbox, whose domain must also be verified in Resend.
- In local environments without `RESEND_API_KEY`, email delivery is safely skipped with a console warning while in-app notifications and status updates still succeed.

## Testing

Offline unit tests (no network or database required) cover the mailer and document request triggers:

- [src/lib/email.test.ts](../src/lib/email.test.ts) — missing config, empty recipient, Resend API errors, rejected promises, URL resolution, and rendered HTML output for all document request statuses, the pickup claim pass, and general notification emails.
- Component tests next to each template (`email-layout.test.tsx`, `otp-verification.test.tsx`, `account-emails.test.tsx`, `document-request-status.test.tsx`, `notification-update.test.tsx`) render the templates and assert on copy, colours, and escaping.
- [src/app/(admin)/admin/requests/actions.test.ts](../src/app/(admin)/admin/requests/actions.test.ts) — `updateRequestStatus` and `rejectRequest` DB writes, in-app notifications, email dispatch (including the booked appointment), duplicate-status guard, unpaid completion guard, and graceful handling when email delivery fails.

Run checks with:

```bash
npm test
npm run lint
npm exec tsc -- --noEmit
```
