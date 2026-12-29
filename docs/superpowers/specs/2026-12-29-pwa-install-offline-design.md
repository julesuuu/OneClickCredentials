# OneClick Credentials: home screen installation and offline fallback

Students should be able to reopen OneClick Credentials from their phone's home screen
to check requests. Keep the existing website, sign-in rules, and online workflows.

## Approaches

- Installation alone is simplest but leaves disconnected students with a browser error.
- **Selected: installation with an offline page.** A small service worker adds a clear
  recovery path without storing student records for offline use.
- Push notifications could alert students to changes but require separate consent,
  subscription management, and delivery infrastructure. Defer them.

## Proposed behavior

Offer **Install app** in the student dashboard menu. On supported Android browsers,
open the browser's install prompt when available. Otherwise show browser-specific
instructions where supported, including Share → Add to Home Screen on iPhone Safari.
Hide the action in standalone mode. Installation is optional.

Use a Next.js web app manifest, branded icons and theme colors over HTTPS. Launch
`/dashboard` in a standalone window, respecting existing sign-in and role redirects.
The operating system controls the launch screen.

After a successful online setup, a failed network navigation within the app shows:

> You're offline. Reconnect to access OneClick Credentials.  
> **Try again**

Retry the original page. Cache only the self-contained public offline page in the
service worker. Never cache account pages, requests, documents, payments or API
responses there. Preserve HTTP errors and redirects. Never queue or replay submissions.

## Checks

Verify installation and standalone launch on Android, iPhone instructions, signed-out
redirects, offline launch and retry after reconnecting. Inspect the service worker
cache for private data and check that online request and payment flows still work.
