import { capture, type Guide } from './guide-data';

const missingEmail =
  'Missing an email? Check Spam or Junk. In iCloud Mail, open Junk, select the OneClick message you expected and move it to your Inbox. This can help future messages reach your Inbox.';

const trackRequests = capture(
  'transactions',
  'The “Track requests” button is in your dashboard profile card.',
);
const profile = capture('profile', 'The “Complete Profile” button is under “Student profile”.');
const forgot = capture('forgot', 'The “Forgot your password?” link is next to “Password”.');

export const guides: readonly Guide[] = [
  {
    id: 'sign-in',
    title: 'Get started and sign in',
    steps: [
      {
        instruction: 'If you’re new, tap “Sign Up” at the top of the sign-in card.',
        note: 'Already have an account? Go to step 4.',
        visual: capture(
          'signup',
          'The “Sign Up” tab is at the top of the sign-in card, beside “Sign In”.',
        ),
      },
      {
        instruction:
          'Enter your name and email address, then choose a password. Tap “Create an account”.',
        visual: capture('create', 'The “Create an account” button is below the three fields.'),
      },
      {
        instruction:
          'Check your inbox. Enter the six-digit code from the email and tap “Verify code”.',
        note: 'For a sample email, open “Find my email code (OTP)” below.',
        visual: capture('verify', 'Six boxes appear above the “Verify code” button.'),
      },
      {
        instruction:
          'If you still need to sign in, enter your email address and password. Tap “Login”.',
        visual: capture('login', 'The “Login” button is below the password field.'),
      },
      {
        instruction: 'If you see “Complete Profile” on your dashboard, tap it.',
        note: 'Enter your details and tap “Continue” on each screen. On the last screen, tap “Save profile”.',
        visual: profile,
      },
      {
        instruction:
          'To reset your password, go to the sign-in page and tap “Forgot your password?”',
        visual: forgot,
      },
    ],
  },
  {
    id: 'otp',
    title: 'Find my email code (OTP)',
    steps: [
      {
        instruction:
          'Leave the website open. Switch to your email app and find the latest email from OneClick Credentials.',
        note: missingEmail,
        visual: {
          kind: 'example',
          key: 'inbox',
          format: 'inbox',
          label: 'Example',
          heading: 'OneClick Credentials',
          body: 'Inbox',
          highlight: 'Verify Your Email Address',
        },
      },
      {
        instruction: 'Find the six-digit code in your email. The code below is only an example.',
        visual: {
          kind: 'example',
          key: 'verification',
          format: 'code',
          label: 'Example',
          heading: 'Verify Your Email Address',
          body: 'Verification code',
          highlight: '482916',
        },
        note: 'Never share your code. To reset your password, use the link in the email titled “Reset your password”.',
      },
      {
        instruction:
          'Return to the website. Enter your code under “Email Code” and tap “Verify code”.',
        visual: capture('verify', 'The “Email Code” field has one box for each digit.'),
        note: 'If your code expires, request a new one. For a new account, tap “Resend Verification Email” when it becomes available. Use the most recent code.',
      },
    ],
  },
  {
    id: 'install',
    title: 'Install OneClick on Android or iPhone',
    steps: [
      {
        instruction: 'Open oneclickapp.online on your phone. Follow the steps for your device.',
        visual: {
          kind: 'example',
          key: 'install-app',
          format: 'install',
          label: 'Example',
          heading: 'Student dashboard',
          body: 'Menu → Account',
          highlight: 'Install app',
        },
      },
      {
        instruction: 'Android: In Chrome, sign in and open the dashboard menu. Under “Account”, tap “Install app” and confirm.',
        note: 'If you don’t see it, open Chrome’s ⋮ menu and choose “Add to Home screen” → “Install”.',
      },
      {
        instruction: 'iPhone: In Safari, tap Share → “Add to Home Screen”. If you see “Open as Web App”, turn it on. Tap “Add”.',
      },
      {
        instruction: 'Tap the OneClick icon on your Home Screen. Sign in if asked.',
        note: 'You need an internet connection to view or submit requests. If you’re offline, reconnect and tap “Try again”.',
      },
    ],
  },
  {
    id: 'request',
    title: 'Request a document',
    steps: [
      {
        instruction: 'On your dashboard, tap “Request documents”.',
        visual: capture('new', 'The “Request documents” button is in your dashboard profile card.'),
        note: 'If you see “Complete Profile” instead, tap it and save your details first.',
      },
      {
        instruction:
          'Tap each document you need. A check mark appears next to each document you select.',
        visual: capture('document', 'A check mark appears beside Transcript of Records.'),
        note: 'Each selection adds one copy. If a document is already in an active request, check “Track requests”.',
      },
      {
        instruction:
          'Review the documents and total under “Order Summary”. Tap “Submit Request” once.',
        visual: capture('submit', 'The “Submit Request” button shows the total amount due.'),
      },
      {
        instruction:
          'Save the reference number under “Request details”. If you see “Continue to payment”, tap it.',
        visual: capture(
          'details',
          'The reference number and total appear above “Continue to payment”.',
        ),
        note: 'If you’re unsure whether the registrar received your request, check “Track requests” before submitting it again.',
      },
    ],
  },
  {
    id: 'payment',
    title: 'Pay for a request',
    steps: [
      {
        instruction: 'Check the amount due and tap your preferred payment method.',
        note: 'Choose from the available options: GCash, Maya, QR Ph, or “Cash at pickup”. To pay later, open “Track requests” and tap “Pay now” if it’s available.',
        visual: capture('method', 'GCash is selected as the payment method.'),
      },
      {
        instruction:
          'To pay online, tap “Continue to GCash”, “Continue to Maya”, or “Show QR code”. Follow the checkout instructions.',
        visual: capture(
          'checkout',
          '“Continue to GCash” and “Refresh status” appear below the payment methods.',
        ),
        note: 'To pay in cash, tap “Pay in cash at pickup”. Pay the cashier when you collect your documents. Your payment stays pending until a staff member confirms it.',
      },
      {
        instruction:
          'After paying online, return to the website. Look for “Payment confirmed” on the payment screen or “Paid” in “Track requests”.',
        visual: capture('paid', '“Payment confirmed” appears above “Continue to appointment”.'),
        note: 'If your payment is still marked “Pending”, tap “Refresh status” if available. If you were charged, check with the registrar before paying again.',
      },
    ],
  },
  {
    id: 'tracking',
    title: 'Track my request',
    steps: [
      {
        instruction: 'On your dashboard, tap “Track requests”.',
        visual: trackRequests,
        note: 'On a computer, you can also select “Transactions” in the sidebar.',
      },
      {
        instruction: 'Find your request using the reference number or document name.',
        visual: capture(
          'status',
          '“Ready” appears next to the document name. “Paid” appears under “Payment”.',
        ),
        note: 'Your request and payment have separate statuses. “Paid” does not mean your document is ready.',
      },
      {
        instruction: 'Check the status next to the document name.',
        note: '“Submitted” means the registrar received your request. “Processing” means the registrar is working on it. If you see “Ready”, check your appointment. “Completed” means the registrar has finished your request.',
      },
      {
        instruction: 'To cancel an unpaid request, open Transactions and tap “Cancel request” while the status is “Submitted”.',
        note: 'Cancel any scheduled pickup first. Wait for any online payment to finish. If the request is paid, processing has started, or the button is unavailable, contact the registrar.',
      },
      {
        instruction: 'If your request is marked “Rejected”, read the reason before trying again.',
        note: '“Cancelled” means your request is no longer active. “Refunded” means your payment was returned. Ask the registrar if you’re unsure why your request was rejected or what to do next.',
      },
    ],
  },
  {
    id: 'notifications',
    title: 'Check notifications and emails',
    steps: [
      {
        instruction: 'Tap the bell at the top right of your dashboard.',
        visual: capture('bell', 'The bell is beside the account button.'),
        note: 'To get alerts while the app is closed, turn on “Push on this device” and allow notifications. On iPhone or iPad, open the app from your Home Screen first. After signing out, turn alerts on again the next time you sign in.',
      },
      {
        instruction: 'Read the latest update for your document.',
        visual: {
          kind: 'example',
          key: 'ready-alert',
          format: 'notification',
          label: 'Example',
          heading: 'Ready for Pickup',
          body: 'Your Transcript of Records request is ready for pickup.',
          highlight: 'Ready for Pickup',
        },
        note: 'If the registrar is still processing your request, wait for the next update. If your document is ready for pickup, check your appointment.',
      },
      {
        instruction:
          'Look for an email about the same document. If it includes a pickup date and session, make a note of both.',
        visual: {
          kind: 'example',
          key: 'ready-email',
          format: 'email',
          label: 'Example',
          heading: 'Your Transcript of Records is ready for pickup',
          body: 'Please schedule an appointment to claim your documents.',
          highlight: 'Book pickup appointment',
        },
        note: 'If the email asks you to book an appointment, first check “Track requests” to see if you already have one.',
      },
      { instruction: missingEmail },
    ],
  },
  {
    id: 'pickup',
    title: 'Schedule a pickup and collect my documents',
    steps: [
      {
        instruction:
          'Open “Track requests” and look under “Pickup”. If you see “Scheduled”, skip to step 5.',
        visual: capture('scheduled', '“Scheduled” appears after the pickup date and session.'),
        note: 'If you see “Cancelled”, your previous appointment is no longer valid.',
      },
      {
        instruction: 'To book an appointment, tap “Schedule pickup” when it becomes available.',
        visual: capture('schedule', '“Schedule pickup” appears below “Ready to schedule”.'),
        note: 'You can also book an appointment after choosing to pay in cash or after your online payment is confirmed.',
      },
      {
        instruction: 'Tap an available date on the calendar.',
        visual: capture('calendar', 'The calendar highlights the selected pickup date.'),
        note: 'Dates shown in gray are unavailable. If no dates are available, check again later.',
      },
      {
        instruction: 'Choose AM or PM. Check the date and session, then tap “Confirm appointment”.',
        visual: capture('confirm', 'The date and session appear above “Confirm appointment”.'),
      },
      {
        instruction:
          'Check your appointment details. Once your request says “Ready”, visit the registrar during your scheduled session.',
        visual: capture(
          'booked',
          '“Appointment booked” shows the reference number, date, and session.',
        ),
        note: 'If you chose to pay in cash, pay the cashier at pickup. If your documents aren’t ready by your appointment date, contact the registrar.',
      },
      {
        instruction: 'Once your request is Ready and your pickup is booked, show the QR code from your latest pickup email and a valid ID at the registrar counter. You can also tap “View claim stub” in Transactions.',
        note: 'If the code cannot be scanned, give the registrar your request reference number. You still need a valid ID. Collect your documents within 30 days of the Ready notification.',
      },
    ],
  },
  {
    id: 'troubleshooting',
    title: 'Solve common problems',
    steps: [
      {
        instruction: missingEmail,
        note: 'If it’s missing from both folders, check the email address you entered.',
      },
      {
        instruction: 'Waiting for a verification code?',
        note: 'For a new account, tap “Resend Verification Email” when available. Use only the latest code.',
      },
      {
        instruction:
          'To reset your password, tap “Forgot your password?” on the sign-in page and enter your email address. Open the link in the email titled “Reset your password”.',
        visual: forgot,
      },
      {
        instruction:
          'Can’t start a request? Tap “Complete Profile” on your dashboard and save your details.',
        visual: profile,
      },
      {
        instruction:
          'Can’t find a request or payment? Tap “Track requests” on your dashboard and check the reference number and payment status.',
        visual: trackRequests,
        note: 'If you’re still unsure, give the registrar your reference number and explain what happened. Never send your password or verification code.',
      },
    ],
  },
];
