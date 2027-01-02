# Payment status feedback

1. Hold a payment refresh response in Chromium. Check that the keyboard
   user sees a pending label, retains focus, and cannot issue a second
   refresh until the first finishes. Check both the request and return page.
2. Open the legacy cancellation link with a paid transaction. Replace
   the unverified charge claim with advice to check the request before retrying.
3. Use React transitions around existing refreshes. Keep provider checks,
   payment eligibility, action destinations and stored payment data unchanged.
4. Run offline, database and browser suites separately, then verify lint,
   types, production build and preview. Use only disposable data and test providers.
