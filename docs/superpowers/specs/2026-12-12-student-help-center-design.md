# Student Help Center

## Intent

Students who are less comfortable with technology need to recognize what they see
on their phones and know what to tap next. They should be able to look up a single
task, including when locked out, without learning a second navigation system.

## Agreed experience

The landing page alone has a floating “?” link and a footer link named “Help”.
Both lead to `/help`. Public Help, authentication and legal pages share the
landing page header. Signed-in students use “Help” in the dashboard sidebar
or mobile drawer. Opening `/help` as a student redirects to `/dashboard/help`,
which keeps the student navigation and renders the same guides.

English is the default. The English / Filipino selector switches all eight guides
in place, preserving open topics. A first-party `help-language` cookie remembers
the choice on this browser for a year across both routes. The instructions,
examples, and image descriptions use the selected language. Keep actual button
labels, statuses, screenshots and email subjects in English to match the app.

Show “What do you need help with?” and eight collapsed, clearly labeled topics.
Tapping a heading reveals the entire numbered guide underneath. Students scroll
freely and tap the heading again to collapse. No navigation between steps, carousel, Next/Back
controls, required zoom or nested menus. Example expanded state:

```text
▸ Get started and sign in
▾ Find my email code (OTP)
  1. Open the email titled “Verify Your Email Address”.
     [Example inbox with that message outlined]
  2. Find the verification code.
     [Example email with the code outlined]
  3. Return to the verification screen. Enter your own code.
     [Mobile view highlighting the code field]
  Never share your code.
▸ Request a document
```

## Guide coverage

In this order, cover:

1. Get started and sign in — account setup, sign-in and how to reach recovery.
2. Find my email verification code (OTP) — explain one-time passwords, distinguish
   verification, sign-in and reset messages where supported, and show where to
   enter a code and how to handle missing or expired codes.
3. Request a document — use New Request on the dashboard, select documents,
   review, submit and recognize confirmation.
4. Pay for a request — explain available methods, online checkout vs. cash on
   pickup, and how to check payment status. Stop at external payment handoff,
   then show the return to the app.
5. Track my request — use Track requests on mobile or Transactions on desktop, explain visible statuses and what to
   do next, including rejection and completion.
6. Check notifications and emails — find the bell, read an update and recognize
   a matching example email. Explain which updates require action.
7. Book a pickup appointment and claim documents — distinguish “Ready” with
   and without a booking, select a date/session and find confirmed pickup details.
8. Solve common problems — missing mail, trouble signing in, payment or request
   status unclear. Include verified recovery or contact paths where available.

Check steps and labels against the current student flows before publication.
Do not infer available options from email templates alone or invent registrar
policies, processing times, payment guarantees or support contacts.

## Approaches

- **Chosen: expandable illustrated guides.** A continuous manual with jump links
  is easy to scan but exposes unrelated steps. A one-step walkthrough adds
  controls and makes looking back harder. Expandable topics keep the initial list
  short while preserving all steps of the chosen task.
- **Chosen: hybrid imagery.** All screenshots maximize recognition but require
  recapture for every change. All recreated UI risks drifting from the product.
  Use actual mobile captures for navigation and actions, and recreated examples
  for inbox messages, codes, emails and notification contents.

## Proposed implementation choices

- Use the existing Next.js App Router, theme and accessible shadcn accordion.
  Allow multiple open topics so opening another does not move earlier content.
  Use full-width heading targets at least 44px high, visible focus, clear
  expanded indicators and keyboard support. Keep a single readable column.
- Store English and Filipino content in `guides.en.ts` and `guides.fil.ts`.
  Both use the same topic IDs, step order and visual keys. `guide-data.ts`
  holds the shared screenshot dimensions and types. No CMS, search, new
  database tables or changes to student workflows in this release.
- Pair each visual action with one short instruction and one image or example.
  Capture the real UI at phone width with fictional test data in a controlled
  environment. If needed, supply fixtures to the actual UI locally. No real
  payments, student details, codes or live links in examples. Crop to the target
  and enough context to locate it. Add an outline or arrow without covering text.
  Store optimized assets locally; reserve image space and load on demand.
- Label recreated content “Example”. Reuse presentational components where
  practical or mirror their visible output in static markup. No authenticated
  data fetching, mail sending, clickable imitation buttons or input fields.
  Keep instructions usable without images and avoid relying on color alone.
- Builder chooses exact wording, crops, visual assets, component boundaries
  and link placement within the three entry points. Recapture affected examples
  when corresponding student screens change.

## Acceptance

Verify entry points signed out and as a student. Switch languages with topics
open, then reload to check the saved language. On a 320px-wide phone, a
typical phone and desktop, check all topics for legibility, overflow, focus,
expand/collapse and correct step order. Compare each guide with the actual
flow and check that examples contain only fictional data. A student should be
able to locate an OTP, identify how to start a request and tell whether a
pickup still needs booking using the guide alone.
