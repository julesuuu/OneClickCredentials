# Registrar decision checks

1. Reproduce delayed rejection and release after a booking change in disposable
   PostgreSQL. Check stored state, notifications and email attempts.
2. Compare the displayed request status and revision on rejection. Reset the
   confirmation when the status changes during a background refresh.
3. Pass the displayed scheduled pickup ID and timestamp on release, or explicit
   absence. Check under the request lock and preserve walk-in release.
4. Run offline and database tests, TypeScript and lint. Keep hosted data untouched.
