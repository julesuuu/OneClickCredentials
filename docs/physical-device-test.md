# Physical device acceptance checklist

Test date: ______ · Deployed commit: ______ · Tester: ______

Use the same HTTPS deployment for both roles. Confirm the mobile fixes are
deployed before retesting. Use synthetic records, a mailbox you control and
separate student and registrar sessions. Use cash with a test record or
verified Xendit Test Mode only. Stop if a real payment is requested.

## Test results and pending retests

| Device or service | Reported symptom | Retest result |
| --- | --- | --- |
| iPhone 11 | Date of birth extends past the right edge | Pending |
| Small Android phone | Request progress stacks vertically | Pending |
| Student header | Unread count is too large and clips at the top | Pending |
| Test student notification | The test address was not a real mailbox. Resend recorded a bounce. | Excluded from delivery results |
| Real mailboxes, including Gmail | The tester confirmed delivery to the real addresses tested. | Passed |

## 1. iPhone 11 · Safari

- [ ] Onboarding → Personal information: compare the empty Date of birth field with the fields above and below. Both edges align and the page does not scroll sideways.
- [ ] Tap the field, choose a date, change it and continue. Confirm the review shows the selected day, month and year.
- [ ] Open Edit profile and repeat. Save, reload and check the date again.
- [ ] Rotate the phone, open the keyboard and try larger text. Check that labels, controls and Continue remain reachable.

## 2. Small Android phone · Chrome

- [ ] Start a new request in portrait. Details, Payment and Pickup appear in one horizontal row with aligned circles and connecting lines.
- [ ] Select a document, continue to payment and open the saved request from Transactions. Check both progress indicators for clipping, sideways scroll and the correct current step.
- [ ] Check that completed steps show a check mark and unavailable steps cannot be selected.

## 3. Notifications · both phones

- [ ] With no unread messages, the bell has no count.
- [ ] Generate an update from the registrar session. Check the count with one and several unread notices, and `9+` if available. The badge stays inside the header when scrolled to the top and farther down.
- [ ] Tap the bell, open a notice, then mark all as read. Confirm the count disappears after refresh.
- [ ] Repeat in dark mode. With VoiceOver or TalkBack, check that the bell announces the full unread count once.

## 4. Request and pickup · phone and registrar camera

- [ ] Submit a cash request. Before booking, confirm an unpaid Submitted request offers cancellation. Do not cancel the record used for the rest of this test.
- [ ] Book a future date and session. Reschedule, then confirm the new slot persists. Cancelling the pickup alone should leave the request active.
- [ ] Move the request to Processing. Check that the student cannot cancel the request. Mark it Ready and open Transactions → View claim stub on the phone.
- [ ] In registrar Requests, deny camera access and look up the reference manually. Then allow camera access in browser settings and scan the phone QR. Confirm the correct record opens, the camera stops and scanning does not release documents.
- [ ] Verify ID and document details. Confirm release is blocked before payment. Record only the test payment and mark completed before the scheduled date.
- [ ] Refresh both sessions. Request and scheduled pickup show Completed, original pickup date remains, the stub disappears and only one completion notice appears.
- [ ] With a keyboard, verify Tab order, Enter, Escape and focus return from dialogs. Check AM/PM selection with arrow keys.

## 5. Optional email regression checks · real inboxes only

- [ ] Use a Gmail inbox you control. Optionally repeat with a real iCloud inbox. Check registration OTP at the account address. For later notices, check the profile contact address if different. Do not send to the fictitious student address.
- [ ] Check request receipt, booking, Processing, Ready, payment and completion messages. Verify links, reference, amount, dates and mobile layout.
- [ ] Booking confirms a slot. Ready includes the valid ID, claim stub, fallback reference and 30-day reminder. Confirm completion arrives once.
- [ ] Compare inbox and spam folders with [Resend delivery events](https://resend.com/emails). Record the UTC time, message ID and delivery outcome privately. Provider acceptance alone does not prove inbox delivery.

### Only if Apple rejects a message to a confirmed real mailbox

1. Do not repeatedly resend to a bounced or suppressed address. Keep the SMTP response, Apple transaction ID and Resend message ID private.
2. Check [Resend Domains](https://resend.com/domains). In a delivered Gmail message, use **Show original** to check the actual From domain and SPF, DKIM and DMARC results.
3. Check the sending domain against [Resend’s DMARC guide](https://resend.com/docs/dashboard/domains/dmarc). A `554 5.7.1 [HM08]` code indicates a policy rejection and does not establish the cause on its own.
4. Ask [Resend support](https://resend.com/help) to investigate the rejection, sending IP and suppression status. If unresolved, follow [Apple’s postmaster instructions](https://support.apple.com/en-us/102322). Retest once after remediation with an eligible test address.

## Record a failure

Copy this block for each issue. Redact names, addresses, OTPs, QR codes,
student numbers and payment details before sharing screenshots.

```text
Device / OS version / browser version:
Page, orientation and text size:
Steps:
Expected:
Observed:
Time and time zone:
Retest result and build:
```
