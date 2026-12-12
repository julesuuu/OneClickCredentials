export type Visual =
  | { kind: 'capture'; key: string; alt: string; width: number; height: number }
  | {
      kind: 'example';
      key: string;
      format: 'inbox' | 'email' | 'code' | 'notification';
      label: string;
      heading: string;
      body: string;
      highlight: string;
    };

export interface Step {
  instruction: string;
  visual?: Visual;
  note?: string;
}

export interface Guide {
  id: string;
  title: string;
  steps: readonly Step[];
}

const capture = (key: string, height: number, alt: string): Visual => ({
  kind: 'capture',
  key,
  width: 780,
  height,
  alt,
});

const menu = capture('menu', 142, 'The sidebar button is to the left of Dashboard.');
const transactions = capture('transactions', 386, 'Transactions is below New Request in the menu.');
const profile = capture('profile', 336, 'Complete Profile appears under Student profile.');
const forgot = capture('forgot', 216, 'Forgot your password? is beside the Password label.');

export const guides: readonly Guide[] = [
  {
    id: 'sign-in',
    title: 'Get started and sign in',
    steps: [
      {
        instruction: 'On the login page, tap Sign Up if you’re new.',
        note: 'Already have an account? Go to step 4.',
        visual: capture('signup', 232, 'Sign Up is at the bottom of the login form.'),
      },
      {
        instruction: 'Enter your name, email and a password. Tap Create an account.',
        visual: capture('create', 660, 'Create an account is below the three fields.'),
      },
      {
        instruction: 'Check your inbox. Enter the six digits from your email and tap Verify code.',
        note: 'For a sample email, open “Find my email code (OTP)” below.',
        visual: capture('verify', 330, 'Six boxes above Verify code.'),
      },
      {
        instruction: 'If you see the login page, enter your email and password and tap Login.',
        visual: capture('login', 508, 'Login is below Password.'),
      },
      {
        instruction: 'On your dashboard, tap Complete Profile if it appears.',
        note: 'Fill in your details, tap Continue on each screen, then tap Save profile.',
        visual: profile,
      },
      {
        instruction: 'If you forget your password, tap Forgot your password? on the login page.',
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
          'Keep the code screen open. Switch to your email app and open the newest matching message.',
        note: 'An OTP is a one-time password. For a new account, look for “Verify Your Email Address”. For email sign-in, look for “Your Sign-In Code”.',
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
        instruction: 'Find the six digits in the email. Use your own code, never the sample below.',
        visual: {
          kind: 'example',
          key: 'verification',
          format: 'code',
          label: 'Example',
          heading: 'Verify Your Email Address',
          body: 'Verification code',
          highlight: '482916',
        },
        note: 'Never share your code. If you’re resetting your password, look for the link in “Reset your password” instead.',
      },
      {
        instruction:
          'Switch back to the website. Enter the digits under Email Code and tap Verify code.',
        visual: capture('verify', 330, 'The Email Code field has one box per digit.'),
        note: 'Expired code? For a new account, wait for Resend Verification Email and tap it. For email sign-in, go back to Login, choose Email Code again and tap Send code. Use the newest email.',
      },
    ],
  },
  {
    id: 'request',
    title: 'Request a document',
    steps: [
      { instruction: 'Tap the menu button at the top left of your dashboard.', visual: menu },
      {
        instruction: 'Tap New Request.',
        visual: capture('new', 382, 'New Request is the first item under Menu.'),
        note: 'If it’s greyed out, return to Dashboard and finish Complete Profile first.',
      },
      {
        instruction: 'Tap each document you need. A check mark shows it’s selected.',
        visual: capture('document', 480, 'A check mark appears beside Transcript of Records.'),
        note: 'Each selection adds one copy. You can choose up to 10 documents. If a document is already in an active request, check Transactions.',
      },
      {
        instruction: 'Check the documents and total in Order Summary. Tap Submit Request once.',
        visual: capture('submit', 464, 'Submit Request shows the total below the order summary.'),
      },
      {
        instruction:
          'Keep the reference number shown in Request details. Tap Continue to payment if shown.',
        visual: capture(
          'details',
          518,
          'The reference and total appear above Continue to payment.',
        ),
        note: 'If you’re unsure whether it went through, check Transactions before submitting again.',
      },
    ],
  },
  {
    id: 'payment',
    title: 'Pay for a request',
    steps: [
      {
        instruction: 'On the payment screen, check the amount and tap your preferred method.',
        note: 'Returning later? Open Transactions and tap Pay now if available. Choose GCash, Maya, QR Ph or Cash at pickup from the options shown.',
        visual: capture('method', 904, 'Payment methods with GCash selected.'),
      },
      {
        instruction:
          'For online payment, tap Continue to GCash, Continue to Maya or Show QR code. Follow the checkout instructions.',
        visual: capture(
          'checkout',
          394,
          'Continue to GCash and Refresh status below the payment methods.',
        ),
        note: 'For cash, tap Pay in cash at pickup instead. Pay the cashier when you collect your documents. Payment stays pending until staff confirm it.',
      },
      {
        instruction:
          'After online checkout, return to the site. Look for Payment confirmed or Paid in Transactions.',
        visual: capture('paid', 380, 'Payment confirmed appears above Continue to appointment.'),
        note: 'If it still says Pending, tap Refresh status if available. If you were charged, check with the registrar before paying again.',
      },
    ],
  },
  {
    id: 'tracking',
    title: 'Track my request',
    steps: [
      { instruction: 'Open the dashboard menu and tap Transactions.', visual: transactions },
      {
        instruction: 'Match the reference number or document name to your request.',
        visual: capture(
          'status',
          436,
          'Ready for pickup is beside the document name. Paid appears separately under Payment.',
        ),
        note: 'Check the request status separately from the payment status. Paid does not mean the document is ready.',
      },
      {
        instruction: 'Read the progress shown for your request.',
        note: 'Submitted means it was received. Processing means the registrar is working on it. Ready for pickup means you can check your appointment. Completed means the request is finished.',
      },
      {
        instruction: 'If it says Rejected, read the reason shown before trying again.',
        note: 'Cancelled requests are no longer active. Refunded refers to a payment that was returned. Ask the registrar if the reason or next step is unclear.',
      },
    ],
  },
  {
    id: 'notifications',
    title: 'Check notifications and emails',
    steps: [
      {
        instruction: 'Tap the bell at the top right of your dashboard.',
        visual: capture('bell', 138, 'The bell is beside the account button.'),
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
        note: 'A processing update means you can wait. A pickup update means you should check your booking.',
      },
      {
        instruction:
          'Check your email for the same document. If the message shows a date and session, keep them for pickup.',
        visual: {
          kind: 'example',
          key: 'ready-email',
          format: 'email',
          label: 'Example',
          heading: 'Your Transcript of Records is ready for pickup',
          body: 'Please schedule an appointment to claim your documents.',
          highlight: 'Book pickup appointment',
        },
        note: 'If the message asks you to book, check Transactions for an existing appointment first.',
      },
    ],
  },
  {
    id: 'pickup',
    title: 'Book a pickup and collect documents',
    steps: [
      {
        instruction: 'Open Transactions and check Pickup. If it says Scheduled, skip to step 5.',
        visual: capture('scheduled', 256, 'Scheduled appears after the pickup date and session.'),
        note: 'If Pickup says Cancelled, the old date is no longer booked.',
      },
      {
        instruction: 'If you need a booking, tap Schedule pickup when available.',
        visual: capture('schedule', 438, 'Schedule pickup is below Ready to schedule.'),
        note: 'You can also continue to the appointment screen after choosing cash or confirming online payment.',
      },
      {
        instruction: 'Tap an available date on the calendar.',
        visual: capture('calendar', 668, 'An available day selected on the pickup calendar.'),
        note: 'Greyed-out dates are unavailable. If no dates are open, check again later.',
      },
      {
        instruction: 'Choose AM or PM. Check the date and session, then tap Confirm appointment.',
        visual: capture(
          'confirm',
          600,
          'The chosen session and date appear above Confirm appointment.',
        ),
      },
      {
        instruction:
          'Check the booking details. Wait for Ready for pickup before going to the registrar during your scheduled session.',
        visual: capture('booked', 424, 'Appointment booked shows the reference, date and session.'),
        note: 'If you chose cash, pay the cashier at pickup. If your date arrives before the request is ready, check with the registrar.',
      },
    ],
  },
  {
    id: 'troubleshooting',
    title: 'Solve common problems',
    steps: [
      {
        instruction: 'No email? Check Spam or Junk and confirm you used the right email address.',
        note: 'For a new account, tap Resend Verification Email when available. For sign-in, choose Email Code again and tap Send code. Only use the latest code.',
      },
      {
        instruction:
          'Can’t sign in? Tap Forgot your password? and enter your email. Open the link in “Reset your password”.',
        visual: forgot,
      },
      {
        instruction:
          'New Request unavailable? Tap Complete Profile on your dashboard and save your details.',
        visual: profile,
      },
      {
        instruction:
          'Missing request or payment? Open Transactions and check the reference and payment status.',
        visual: transactions,
        note: 'If you’re still unsure, give the registrar your reference number and explain what happened. Never send your password or verification code.',
      },
    ],
  },
];
