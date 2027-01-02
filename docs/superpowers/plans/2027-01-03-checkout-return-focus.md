# Checkout return focus

1. Reproduce keyboard focus loss when a manual payment check replaces the
   pending view with a confirmed or expired checkout.
2. Focus the updated result heading when the check button disappears.
   Preserve focus on an unchanged pending result or when the student
   has moved to Back to transactions. Leave initial page visits alone.
3. Verify the next Tab destination on narrow and desktop Chromium.
   Keep reconciliation, payment rules and destinations unchanged.
4. Run offline, disposable database and simulated checkout tests separately,
   then check lint, types, production build and PR checks.
