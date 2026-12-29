# Student Web Push

Students opt in from the bell on each browser or installed PWA. Each in-app
update gets a short, fixed lock-screen message and opens Transactions. Email,
read state and the offline page stay independent. iOS requires a Home Screen
installation. Subscriptions stop at sign-out or session expiry; enable again
after signing back in.

Use browser Web Push with VAPID and the existing worker. This supports closed
tabs without a hosted messaging SDK. Polling only reaches open pages. Delivery
is best effort after the response; no delivery guarantee or retry queue.
