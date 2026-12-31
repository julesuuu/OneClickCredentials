# Physical device acceptance checklist

Test date: ______ · Deployed commit: ______ · Tester: ______

Use the same HTTPS deployment for both roles. Confirm the mobile fixes are
deployed before retesting. Use synthetic records, a mailbox you control and
separate student and registrar sessions. Use cash with a test record or
verified Xendit Test Mode only. Stop if a real payment is requested.

## Test results

| Device or service | Reported symptom | Retest result |
| --- | --- | --- |
| iPhone 11 | Date of birth extends past the right edge | Passed |
| Small Android phone | Request progress stacks vertically | Passed |
| Student header | Unread count is too large and clips at the top | Passed |
| Test student notification | The test address was not a real mailbox. Resend recorded a bounce. | Excluded from delivery results |
| Real mailboxes, including Gmail | The tester confirmed delivery to the real addresses tested. | Passed |
| iCloud delivery | Apple initially rejected linked notifications with `554 5.7.1 [HM08]`. | Mixed after PR #158: the first run had no bounces, but a link-free pickup confirmation bounced in the second run. |
| iCloud inbox placement | The original registration code landed in Junk. | Failed across the new account test: the tester found verification, OTP, 2FA and student request updates in Junk. |
| Optional email checks | Message content, links, layout and delivery events are still under review. | In progress |

## Android retest · 30 December 2026 · `0122fbe`

On the hosted demo, the tester reported that the dashboard checks passed
after refreshing. The request progress, document selection and total also
passed in portrait before continuing to payment.

The tester confirmed the document details and amount for Cash at pickup,
booked PM and rescheduled to AM. The AM slot persisted after refresh. The
progress indicators, calendar, session controls and confirmation dialog fit
the phone without clipping, overlap or horizontal scrolling.

After the registrar moved the request to Processing and then Ready, the
tester confirmed one notice for each change and the expected notification
badge. Request cancellation was unavailable after Processing. The claim
stub fit the screen, the QR was fully visible, the reference and AM pickup
matched, and payment remained Pending.

The tester confirmed manual reference lookup after denying camera access.
After granting access, the registrar scanned the Android claim stub,
opened the matching request and AM pickup, and confirmed the camera turned
off. Scanning left the request Ready and payment Pending. Release was
unavailable while unpaid.

The registrar recorded one simulated cash payment and completed the same
Ready/Paid request from Appointments. After refresh on Android, the tester
confirmed that the request and pickup showed Completed, payment stayed Paid,
the rescheduled AM slot remained visible, the claim stub was gone, and
exactly one completion notice arrived. The Android workflow rehearsal
passed; the Chrome sign-in display issue remains open separately.

During a basic TalkBack check, the tester heard element names and usage
instructions. Exact notification wording and full screen-reader coverage
remain unverified.

**Open: desktop-sized view during Google sign-in.** On Android, start from
the mobile sign-in page, choose Google, select a test account and observe the
first dashboard render before refreshing. The account chooser appeared scaled
down and the dashboard opened in desktop layout. Refreshing restored the mobile
layout. The dashboard should fit the phone on first load.

On a POCO M7 Pro 5G, the tester repeated the flow in Chrome. **Desktop site**
was unchecked after sign-out, checked on Google's account chooser and still
checked on the dashboard before refresh. The tester found no matching site
exceptions. Google sign-in worked in Brave and Firefox on the same phone.
The trigger remains unknown. Check Chrome's default view, then turn off Desktop site
on the chooser and repeat sign-in. Verify the first dashboard load and a
second sign-in without manual changes. Chrome version and results pending.

## Hosted retest · 29 December 2026

The tester reported these results on a physical iPhone in Safari at
`oneclickapp.online`:

- Google sign-in returned to the student dashboard. Transactions showed
  the rehearsal request as Paid and Completed with January 4 AM pickup. The claim
  stub was gone and there was no horizontal scrolling.
- Signed in as admin, the tester scanned a different demo student's claim
  stub. The request details opened with the matching reference.
  This retest covered lookup only. Camera shutdown and release
  safeguards were not independently rechecked during this scan.

The Android results below are from the earlier checklist.

## 1. iPhone 11 · Safari

- [x] Onboarding → Personal information: compare the empty Date of birth field with the fields above and below. Both edges align and the page does not scroll sideways.
- [x] Tap the field, choose a date, change it and continue. Confirm the review shows the selected day, month and year.
- [x] Open Edit profile and repeat. Save, reload and check the date again.
- [x] Rotate the phone, open the keyboard and try larger text. Check that labels, controls and Continue remain reachable.

## 2. Small Android phone · Chrome

- [x] Start a new request in portrait. Details, Payment and Pickup appear in one horizontal row with aligned circles and connecting lines.
- [x] Select a document, continue to payment and open the saved request from Transactions. Check both progress indicators for clipping, sideways scroll and the correct current step.
- [x] Check that completed steps show a check mark and unavailable steps cannot be selected.

## 3. Notifications · both phones

- [x] With no unread messages, the bell has no count.
- [x] Generate an update from the registrar session. Check the count with one and several unread notices, and `9+` if available. The badge stays inside the header when scrolled to the top and farther down.
- [x] Tap the bell, open a notice, then mark all as read. Confirm the count disappears after refresh.
- [x] Repeat the layout check in dark mode.

### Student dashboard retest

Use a fresh browser profile and the revised build. Record browser, OS,
assistive technology and the words actually spoken for each control.

- [ ] On first load, wait five seconds. The dashboard stays usable without
  an install sheet. Open **Account → Install app** and verify the native
  prompt or browser instructions. Confirm the option is hidden when launched
  from the installed app.
- [ ] With VoiceOver and TalkBack, check no unread notices, one notice and
  more than nine. With **9+** visible, confirm the exact count is spoken once.
  Check readability in both themes.
- [ ] Use voice control to open notifications and the photo picker. Check
  the photo action with initials and with a photo. Dismiss each panel and
  confirm focus returns to the control that opened it.

## 4. Request and pickup · phone and registrar camera

- [x] Submit a cash request. Before booking, confirm an unpaid Submitted request offers cancellation. Do not cancel the record used for the rest of this test.
- [x] Book a future date and session. Reschedule, then confirm the new slot persists. Cancelling the pickup alone should leave the request active.
- [x] Move the request to Processing. Check that the student cannot cancel the request. Mark it Ready and open Transactions → View claim stub on the phone.
- [x] In registrar Requests, deny camera access and look up the reference manually. Then allow camera access in browser settings and scan the phone QR. Confirm the correct record opens, the camera stops and scanning does not release documents.
- [x] Verify ID and document details. Confirm release is blocked before payment. Record only the test payment and mark completed before the scheduled date.
- [x] Refresh both sessions. Request and scheduled pickup show Completed, original pickup date remains, the stub disappears and only one completion notice appears.
- [x] With a keyboard, verify Tab order, Enter, Escape and focus return from dialogs. Check AM/PM selection with arrow keys.

## 5. Optional email regression checks · real inboxes only

- [ ] Use a Gmail inbox you control. Optionally repeat with a real iCloud inbox. Check registration OTP at the account address. Confirm later notices go only to the verified account address. Do not send to the fictitious student address.
- [ ] Check request receipt, booking, Processing, Ready, payment and completion messages. Verify reference, amount, dates and mobile layout. For icloud.com, me.com and mac.com, check for Transactions instructions instead of dashboard links. For other providers, verify the dashboard links.
- [ ] Booking confirms a slot. Ready includes the valid ID, claim stub, fallback reference and 30-day reminder. Confirm completion arrives once.
- [ ] Compare inbox and spam folders with [Resend delivery events](https://resend.com/emails). Record the UTC time, message ID and delivery outcome privately. Provider acceptance alone does not prove inbox delivery.

### iCloud delivery tests · 2026-12-28 UTC

All four tests used the same sender, mailbox, subject and synthetic reference.
Results reflect Resend events; inbox versus Junk placement is unconfirmed.

| Time | Message | Result |
| --- | --- | --- |
| 03:26:26 | A: Plain text without links | Delivered |
| 03:26:32 | B: A with `https://oneclickapp.online/dashboard/transactions` added | Bounced: `554 5.7.1 [HM08]`, `ContentRejected` |
| 03:26:51 | C: Branded notification without the dashboard button or links | Delivered |
| 03:30:53 | D: B with the URL changed to `https://oneclickapp.online` | Bounced: `554 5.7.1 [HM08]`, `ContentRejected` |

Both linked notifications bounced. The tester separately confirmed delivery
of a password reset email with a link. The exact filtering rule is unknown.

**Live retest after PR #158 (03:40–03:44 UTC):** Resend recorded eight
deliveries and zero bounces for iCloud: password reset, request receipt, two
pickup confirmations, Processing, Ready, payment receipt and completion.
The tester confirmed receipt. This run did not include a registration OTP.

**New account retest (03:46–03:49 UTC):** Resend recorded seven deliveries:
verification, request receipt, payment, Processing, Ready, completion and 2FA.
The tester reported Junk placement throughout the flow. The pickup confirmation
at 03:48:21 UTC used the link-free fallback but bounced with `554 5.7.1 Command
rejected` (General). No specific cause was provided.

**Email change (03:52:16 UTC):** Apple rejected “Confirm your new email”
with `554 5.7.1 [HM08]` (Resend: `Transient / ContentRejected`). The tester
could not confirm the new address through that message. Resend recorded
delivery of the same email type to a non-Apple mailbox at 03:50:43 UTC.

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
