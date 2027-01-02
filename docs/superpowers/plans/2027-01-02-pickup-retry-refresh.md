# Wait for the latest pickup before retrying

1. Hold the tracker refresh after a conflicting save. Try reopening the
   dialog by keyboard while the old booking is still visible.
2. Track the refresh outside the dialog so closing it cannot reset the
   pending state. Keep focus on the trigger and block stale retries.
3. After refresh, allow retry with the updated booking or show the existing
   cancellation guidance. Keep the server version check and payment flow intact.
4. Verify both paths on narrow and desktop Chromium with disposable data,
   then run the full suites and build.
