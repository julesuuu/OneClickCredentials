# OneClickCredentials — Student Journey

Scope: one student, end to end — sign-in, onboarding, creating a
multi-document request, paying, booking a pickup, and tracking it to
completion, rejection, or cancellation. For the underlying status machines
see [`request-lifecycle.md`](request-lifecycle.md).

## 1. Submission, payment choice, and pickup booking

```mermaid
flowchart TD
    subgraph Student["Student"]
        entry(["Visit OneClickCredentials<br/>sign in or create account<br/>Better Auth: password, email OTP, 2FA, passkey"])
        newreq["Select active document types<br/>types with an active request are blocked in the form"]
        draft["Browser draft only<br/>document IDs + submit token in session storage<br/>no rows, reference, notice or reservation<br/>review and edit freely, discard anytime"]
        paychoice{"How does the student pay?<br/>choosing alone saves nothing"}
        cash["Choose Cash at pickup<br/>channel becomes CASH, status stays Pending<br/>a Failed payment resets to Pending"]
        online["Choose GCash, Maya, or QR Ph<br/>within channel limit: PHP 100,000 / 100,000 / 50,000<br/>start Xendit checkout"]
        book["Book pickup<br/>pick an open date, today to +90 days, AM or PM<br/>slots with 15+ bookings are flagged busy, not blocked"]
    end

    subgraph System["OneClickCredentials"]
        dRole{"Signed in with student role?"}
        staffexit["Staff go to their own area<br/>admin to /admin, superadmin to /superadmin/accounts"]
        dProfile{"Student profile complete?"}
        onboarding["Onboarding<br/>1 Personal, 2 Student details, 3 Review<br/>submit sets isProfileComplete, then to dashboard"]
        dValid{"Selection valid?<br/>at least 1, all active,<br/>no overlapping active request"}
        submit["Explicit confirmation with submitToken<br/>double-submit returns the same request<br/>creates confirmed Request Pending + Payment Pending<br/>reference OCC-YYYY-####, chosen channel recorded"]
        verify["Verify and mark Paid<br/>webhook callback token checked, amount must<br/>equal payment amount in PHP exactly<br/>return-page check is the fallback"]
        failed["Checkout recovery by attempt state<br/>ACTIVE/STARTING: resume, or explicitly end<br/>UNKNOWN: refresh status only, everything locked<br/>INACTIVE/NONE: edits, cash switch and cancel unlock<br/>explicit cash lock survives switching to online"]
        dPayDone{"Payment step complete?<br/>Paid, or Pending with channel CASH"}
        openDates["Registrar opens pickup dates<br/>AppointmentDate.isOpen"]
        dBook{"Booking allowed?<br/>request not terminal, payment Paid or CASH-Pending,<br/>date open and in window, no live Scheduled pickup"}
        scheduled["Appointment Scheduled<br/>booking a pickup does not mean documents are ready"]
    end

    subgraph XenditLane["Xendit"]
        checkout["Hosted checkout<br/>session expires after 24 hours"]
        xOut{"Checkout outcome?"}
    end

    entry --> dRole
    dRole -- "No" --> staffexit
    dRole -- "Yes" --> dProfile
    dProfile -- "No" --> onboarding
    onboarding --> newreq
    dProfile -- "Yes" --> newreq
    newreq --> draft
    draft --> paychoice
    draft --> dValid
    dValid -- "No: fix selection, error shown" --> draft
    dValid -- "Yes: explicit confirm" --> submit
    paychoice -- "Cash at pickup" --> cash
    paychoice -- "Online now" --> online
    cash --> submit
    online --> submit
    online --> checkout
    checkout --> xOut
    xOut -- "Completed" --> verify
    xOut -- "Expired" --> failed
    xOut -- "Abandoned or cancelled" --> failed
    verify -- "Amount mismatch: logged as PaymentEvent,<br/>payment stays Pending" --> paychoice
    verify --> dPayDone
    cash --> dPayDone
    failed -- "ACTIVE: resume" --> checkout
    failed -- "INACTIVE/NONE: pay another way" --> paychoice
    failed -- "INACTIVE/NONE: edit locally" --> draft
    dPayDone -- "No: choose a payment way" --> paychoice
    dPayDone -- "Yes" --> book
    openDates --> dBook
    book --> dBook
    dBook -- "No: refused, fix payment, date,<br/>or reschedule the existing pickup" --> book
    dBook -- "Yes" --> scheduled
    scheduled --> cont(["Continue: tracking to pickup<br/>see diagram 2"])
```

## 2. Tracking, pickup, and outcome

```mermaid
flowchart TD
    subgraph Track["Student tracking"]
        track["Track one request in transactions<br/>and the request flow page<br/>bell notifications poll every 30s, email on transitions"]
        dAct{"Student action?"}
        cancelAppt["Cancel or reschedule pickup only<br/>appointment changes, request stays active"]
    end

    subgraph Registrar["Registrar (admin)"]
        process["Process the request<br/>Pending to Processing to Ready"]
        rejected(["Rejected<br/>reason required and shown to student<br/>Pending or Failed payment becomes Cancelled<br/>Scheduled pickup becomes Cancelled"])
        refund["Refund a Paid payment<br/>refund completed manually in Xendit<br/>request becomes Cancelled"]
    end

    subgraph Pickup["Pickup and completion"]
        pickup["Pickup day<br/>student shows booking, documents handed over"]
        dCash{"Already Paid?"}
        collect["Cash collected at pickup<br/>admin marks payment Paid"]
        noshow["Student does not show<br/>admin marks appointment No-show<br/>past pickups only"]
        dGate{"Payment Paid?"}
    end

    track --> process
    track --> dAct
    dAct -- "Keep tracking" --> track
    dAct -- "Cancel pickup" --> cancelAppt
    cancelAppt --> track
    dAct -- "Cancel request, when allowed" --> cancelled(["Cancelled by student at the displayed revision<br/>payment Pending or Failed becomes Cancelled<br/>blocked if Paid, Refunded, a pickup is Scheduled, Completed, or No-show,<br/>or the checkout is not NONE/INACTIVE"])
    track -- "Admin rejects instead, at any<br/>active step, reason required" --> rejected
    process --> pickup
    pickup --> dCash
    dCash -- "No, cash at pickup" --> collect
    collect --> dGate
    dCash -- "Yes, paid online" --> dGate
    dGate -- "No: collect cash, admin marks Paid first" --> collect
    dGate -- "Yes" --> completed(["Completed<br/>admin marks request completed<br/>student notified in app and by email"])
    pickup -- "Missed pickup" --> noshow
    noshow --> track
    dCash -- "Paid, then refunded" --> refund
    refund --> cancelled
```

## How to read this

- **Stadium nodes** (`entry`, `cont`, and the diagram-2 outcomes) are entry
  points and terminal outcomes.
- **Diamonds** are server-side guards. The edge label names the failing
  condition; the refused action returns an error and changes nothing.
- **Lanes** group nodes by actor: student actions, system checks and writes,
  the Xendit hosted checkout, and registrar-side actions the student only
  observes through status, notification, and email.
- Diagram 2 continues where diagram 1 ends (`scheduled → cont`).

### Details the boxes compress

- **A draft creates nothing.** Browsing, reviewing and choosing a method
  write no request, payment, reference, history or notice; only the explicit
  confirmation (`confirmRequest`) creates the confirmed request and payment.
  Discarding a draft — or abandoning before confirmation — leaves zero rows.
- **Checkout state gates recovery.** `ACTIVE`/`STARTING` attempts offer resume
  or an explicit end (`endCheckout`, which reconciles with the provider);
  `UNKNOWN` offers refresh only. Only `NONE`/`INACTIVE` unlock edits, cash
  switching and cancellation. Browser abandonment alone unlocks nothing.
- **Explicit Cash permanently locks document edits**, even after switching
  to online (`cashConfirmed` survives); legacy default-Cash rows with no cash
  confirmation stay editable while unpaid and unbooked.
- **Online checkout is not payable on a terminal request.** `canStartCheckout`
  requires payment `Pending`/`Failed` and request not
  `Rejected`/`Cancelled`/`Completed`.
- **An amount mismatch on the webhook is not a failure.** It is recorded as a
  `PaymentEvent` and the payment stays `Pending` for review; the student sees
  the return page in its confirming/review state.
- **Re-checkout reuses live sessions.** An `ACTIVE`/`STARTING` attempt on the
  same channel is resumed; another channel is only possible after explicitly
  ending the checkout and reconciling to `INACTIVE`. A `COMPLETED` session
  redirects straight to the success page for verified-payment checks. A
  verified payment (`Paid`) proceeds to pickup booking; unconfirmed drafts
  and active checkouts never do.
- **Incomplete profiles are redirected, not just warned.** The request flow
  page redirects to `/dashboard/onboarding`; creating a request throws
  "Complete your profile before requesting documents."
- **A refund after completion does not re-open the request.** Marking a
  `Paid` payment `Refunded` sets a non-terminal request to `Cancelled`; a
  `Completed` request stays `Completed`.

## Source of truth

- `src/lib/auth-guards.ts` — `requireStudent` (98),
  `requireCompleteStudentProfile` (108); `src/lib/role-routing.ts` —
  `getRoleHome`; `src/lib/auth.ts` — Better Auth plugins (email OTP, 2FA,
  passkey, admin); `src/app/auth/[path]/page.tsx`
- `src/app/(student)/dashboard/onboarding/OnboardingForm.tsx` — steps
  `["Personal", "Student", "Review"]`;
  `src/app/(student)/dashboard/onboarding/actions.ts` —
  `submitOnboardingAction` sets `isProfileComplete`
- `src/app/(student)/dashboard/requests/new/NewRequestForm.tsx` — browser
  draft store (`createReview`, also used in-memory for saved edits),
  blocked document types; `src/lib/request-confirmation.ts` —
  `confirmRequest`'s transaction, submitToken replay, overlap guard;
  `src/app/(student)/dashboard/requests/[id]/flow-data.ts` — server-derived
  `revision`/`canEdit`/`canCancel`/`checkout` capabilities
- `src/app/(student)/dashboard/requests/[id]/PaymentStep.tsx` — GCash / Maya /
  QR Ph / Cash choices and channel limits in the UI;
  `src/app/(student)/dashboard/requests/flow-actions.ts` —
  `selectCashPayment(paymentId, revision)`, `endCheckout(requestId)`
  (explicit end only), `getAvailableAppointmentDates` (busy threshold 15)
- `src/app/(student)/dashboard/payments/actions.ts` — `startOnlinePayment`
  (session reuse/replacement, `CHECKOUT_STARTED` event);
  `src/lib/xendit.ts` — `XENDIT_CHANNELS`, `CHANNEL_MAX_AMOUNT`,
  `SESSION_TTL_MS` (24h)
- `src/app/api/xendit/webhook/route.ts` — callback token + amount validation;
  `src/app/(student)/dashboard/payments/success/page.tsx` — return-page
  fallback; `src/lib/payments.ts` — `confirmPaymentPaid`,
  `confirmPaymentFailed`
- `src/lib/payment-rules.ts` — `canStartCheckout`, paid/failed transitions;
  `src/lib/appointment-rules.ts` — `canBookAppointment`,
  `isPaymentStepComplete`, 0–90 day window
- `src/app/(student)/dashboard/appointments/actions.ts` — book, cancel,
  reschedule pickup; `AppointmentStep.tsx` — busy-slot flag in the UI
- `src/app/(student)/dashboard/requests/[id]/flow-data.ts` — step completion
  and onboarding redirect; `src/components/notifications/notification-bell.tsx`
  (31) — `refetchInterval: 30_000`
- Admin-side outcomes the student observes:
  `src/app/(admin)/admin/requests/actions.ts`,
  `src/app/(admin)/admin/payments/actions.ts`,
  `src/app/(admin)/admin/appointments/actions.ts`

## Deliberate exclusions

- No per-slot pickup capacity: a slot with 15+ `Scheduled` pickups is only
  flagged busy; booking still succeeds.
- No admin notifications: registrar staff work the `/admin` inbox; the student
  bell and email are one-directional.
- Refunds are manual: the admin marks `Refunded` in the app and completes the
  refund inside Xendit. There is no gateway refund call.
- Staff-impersonated submissions (a superadmin acting as a student, recorded
  via `submittedByStaffId/Name/Role`) are out of scope for this journey.
- Retired flows — enrollment verification, student payment-receipt uploads —
  are not part of the journey and must not be re-added without reopening
  that decision.
- No processing-time guarantee is enforced anywhere; the landing page's
  "5–7 business days" is marketing copy, not a system rule.
