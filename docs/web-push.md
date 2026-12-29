# Student push notifications

1. Apply the `20261229000000_student_push` migration through the normal Prisma
   deployment process. Generate the Prisma client for the new schema.
2. Run `npx web-push generate-vapid-keys` once in a trusted terminal per environment.
   Store `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` (a monitored
   `mailto:` address) in server environment settings. Keep the private key secret
   and reuse the pair across deploys. Changing keys requires new subscriptions.
3. Deploy a production build over HTTPS. The app registers `/sw.js` in production.
   Close existing tabs and reopen after upgrading so the updated worker takes over.
4. Sign in as a student. Open the bell, turn on **Push on this device**, and allow
   notifications. On iOS/iPadOS 16.4 or later, first add the site to the Home Screen
   and open it there. Repeat for each browser or device.
5. In staging, close the student tab and have staff advance a test request.
   Check the lock-screen text and tap to open Transactions. Verify that disabling
   one device leaves other devices active. Sign out to check session cleanup.

Push is best effort. The server checks active sessions before sending. Signing
out stops future sends; already queued notifications may arrive for up to an
hour. Sign in and enable again after sign-out or session expiry. A 404 or 410
from a push service removes that subscription. Never log endpoints or keys.
The bell and email work independently when push is unavailable.
