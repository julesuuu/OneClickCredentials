# Pickup rescheduling conflict recovery

1. Book a synthetic pickup. Change or cancel the booking in the disposable
   database while the student is choosing a different session. Submit the
   old form and verify the newer booking wins.
2. Keep the stale form closed and refresh the tracker as before. Show a
   persistent warning on the affected request, even when the refreshed
   booking no longer has a reschedule button. Clear it on dismissal or retry.
3. Check keyboard recovery, retry and successful saving at narrow and desktop
   widths. Preserve ordinary save errors, cancellation and server rules.
4. Run offline, database and browser suites separately, then lint, type
   checks, build and PR checks. Use isolated email and simulated checkout.
