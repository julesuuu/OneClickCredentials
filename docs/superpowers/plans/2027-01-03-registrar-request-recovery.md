# Registrar dashboard and request queue

1. Check dashboard lookup, queue search, record actions and recovery using
   separate synthetic student and registrar sessions with isolated email.
2. Keep dashboard counts and request dialogs readable at 320 px and 200%
   text. Preserve keyboard return from lookup and rejection dialogs.
3. Return focus to search after clearing filters with or without results.
   Keep a failed request update visible and focus its explanation when
   focus is lost. Never replay a stale rejection. Keep the existing revision,
   release, payment, notification and permission rules.
4. Cover the above with Chromium regressions, verify an intentional retry,
   then review the diff, run the separate suites and check CI and preview.
