# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Students (primary).** Students at a Philippine school or college who need official school credentials — e.g. Transcript of Records, Diploma, Certificate of Enrollment, Good Moral certificate — for employment, transfer, graduation, or further study. They are often on a phone, outside the campus, and need to know what to pay, whether their request has moved, and when to show up to collect it without making repeated trips to the registrar just to ask.

**Registrar staff (secondary).** School administrative staff who receive document requests, move them through processing, confirm payment, open pickup dates, and release documents at pickup. They work at a desktop, processing a queue of requests one at a time.

Accounts carry a completed student profile (personal details plus school details: student number, optional LRN, course, year level) before a student can request documents. Students and admins are separate role-gated areas: `requireStudent()` / `requireAdmin()` in `src/lib/auth-guards.ts`.

## Product Purpose

OneClickCredentials lets a student request school documents online in a single multi-document request, pay for it (online via Xendit hosted checkout, or cash at pickup), book a pickup slot on a date the registrar has opened, and track the whole request — submission, processing, readiness, payment, pickup, completion or rejection — by its reference number, instead of queuing at the registrar's office to file and follow up in person.

Success means a student can submit, pay, book, and follow a request to completion without an in-person follow-up to learn its status, and registrar staff can work the queue from one dashboard without a separate tracking system.

**Current milestone:** this is being built and rehearsed as a capstone defense/demo (settled 2026-12-08 in `todo.md`), with seeded demo data reset by `npm run seed`. That is the present delivery horizon, not the product's purpose: the product is framed as a real registrar service, and the post-defense horizon (live deployment to a named school) is undecided — see Capabilities and Constraints.

## Positioning

One consolidated request, tracked end to end. A neighbouring registrar tool can take an online order, but OneClickCredentials' claim is that a single request — its documents, its payment, and its booked pickup — stays visible as one trackable unit from `Pending` through `Processing`, `Ready`, and `Completed` (or `Rejected` with a reason), under one reference number (`OCC-YYYY-####`), with the student notified at each transition. Payment and pickup are attached to that request, and a request can only be completed after its payment is `Paid`.

## Operating Context

- **Student journey:** sign in → three-step onboarding (personal details → school details → review) → create a multi-document request (duplicate-submit guard via `submitToken`) → choose cash at pickup or Xendit online checkout → book/reschedule/cancel a pickup on an admin-opened date (AM or PM slot, same-day and up to a 90-day window) → follow progress, payment and pickup actions, and rejection reasons in the transactions tracker (`/dashboard/transactions`; `/dashboard` itself is profile-first) → in-app notification bell (30-second polling, mark one/all read) plus transactional email via Resend + React Email at booking and status changes.
- **Public landing page:** Guests see document examples and an illustrative tracker. **Request documents** opens the guarded `/dashboard/requests/new` flow, where students see the active registrar-managed catalog and current fees. The server rechecks prices at confirmation and asks the student to review any change. Both `#documents` and `#pricing` remain valid landing links. Public copy directs students to `/help` and does not list fees, turnaround guarantees, or unverified support hours.
- **Registrar journey:** `/admin` starts with global lookup, followed by a ranked “Needs attention” work queue and today’s AM/PM pickup summary. The five-row queue shows each request once: today’s scheduled pickups with Pending or Processing documents first, then unresolved or inconsistent pickups, online checkout exceptions, oldest Pending requests, and Processing requests (scheduled pickups first). Links open the existing records or full queues; queue link counts describe their own filters and can overlap. Recent activity and requests by status sit below.
- **Pickup and payment context:** Today’s summary counts live Scheduled bookings by Manila day and window, with document readiness and cash due shown separately. Elapsed appointments stay visible as unresolved until staff act; an elapsed slot does not imply a no-show. Pending cash is due at pickup, and ordinary pending online payments stay in Pending payments. Checkout exceptions are active requests with a Pending or Failed online payment whose current attempt is `UNKNOWN` and can be checked in the existing payment record. Ready bookings with missing or incomplete payment context are routed to pickup review. Existing request transitions, cash receipt confirmation, refunds, appointment actions, and availability management remain in their permission-checked workspaces.
- **Devices:** the student flow is mobile-first (rehearsed at phone width); the admin flow is desktop-first (rehearsed at desktop width). See Accessibility & Inclusion.
- **Locale and dates:** pricing is in Philippine pesos (₱, "PHP per copy"); payment channels include GCash, Maya/other e-wallets, cards, QR Ph via Xendit, and cash. Calendar dates are Asia/Manila dates stored at UTC midnight and formatted in UTC to avoid timezone drift.
- **Separate actions students must not confuse:** cancelling a request and cancelling a pickup are different actions; booking a pickup does not mean the documents are ready, and choosing cash at pickup does not mean the request is paid.

## Capabilities and Constraints

**Confirmed capabilities (shipped and verified in `todo.md`, audited 2026-12-08):**

- Next.js 16 (App Router), TypeScript strict mode, Tailwind CSS, shadcn/ui; PostgreSQL via Prisma; Better Auth with email/password, Google sign-in, email-verification OTP, two-factor, and the admin plugin.
- Student profile with editable details and profile photo upload; multi-document requests with reference numbers and a duplicate-submit guard.
- Payments: Xendit hosted checkout with webhook signature verification and amount validation, a return-page status fallback, cash collection with admin "mark paid", manual refunds (admin marks refunded and completes the refund in Xendit — no gateway refund call), and a `PaymentEvent` audit trail on every transition.
- Pickup booking only on dates an admin has opened; reschedule and cancel supported.
- Notifications: student in-app bell and transactional email. Landing page and legal pages (privacy policy, terms of service, data protection).
- Vitest suite: 218 tests passing (24 files) at the 2026-12-08 audit.

**Binding constraints and deliberate exclusions (capstone-milestone decisions, `todo.md`):**

- The completion bar is a capstone defense/demo, not a live school deployment. Whether and how the product continues after the defense is explicitly undecided.
- Xendit is the only payment gateway; the earlier PayMongo integration is historical and must not be rebuilt without reopening the decision. Refunds stay manual.
- Deliberately not built for the demo milestone: per-slot pickup capacity or conflict prevention, an appointment calendar view, admin notifications/announcements, bulk actions, CSV/PDF export or monthly reports, a dedicated notifications page, and scheduled pickup-reminder emails/cron. Revisit only after the defense if the project continues.
- Retired and not to be rebuilt without reopening the decision: student enrollment verification and proof-of-enrollment upload, payment receipt uploads by students, per-module student pages (they redirect to the profile/transactions model), and a separate admin documents page.
- **Undecided, must not be invented:** the named school this would serve live, its official document roster and fee schedule, any processing-time guarantee, and any live-deployment, customer, or testimonial claims.

## Brand Commitments

- The product name is **OneClickCredentials**; request references use the `OCC-YYYY-####` format.
- No named school, school logo, colour identity, or official document/price roster is binding. Prices in the demo seed are illustrative and do not represent a school's fee schedule.
- Legal pages exist at `/privacy-policy`, `/terms-of-service`, and `/data-protection`; future work must keep their substance consistent with the data the product actually collects (student profile, payment records, notifications).

## Evidence on Hand

- **Runnable product:** the full student and admin applications under `src/app/(student)/` and `src/app/(admin)/`, landing sections under `src/components/landing/`, and API/webhook handling for Xendit.
- **Seed data:** idempotent `npm run seed` (`prisma/seed.ts`) — demo admin (`admin@oneclick.edu`), demo student (`demo.student@oneclick.edu`), eight sample student accounts and profiles, and six active document types with illustrative prices. It does not create, clear, or modify requests, payments, appointments, pickup dates, or notifications. For audit coverage of request/payment states, idempotent `npm run demo:states` (`prisma/demo-states.ts`) creates demo-student scenario records (Processing/Ready/Rejected requests; Paid/Pending/Failed/Refunded/Cancelled payments; STARTING/ACTIVE/UNKNOWN/INACTIVE/COMPLETED attempts; booked and unbooked pickups; one no-payment request) and resets them to canonical states on re-run.
- **Decision record:** `todo.md` (scope, shipped features, 2026-12-08 grilling decisions, retired items) and the historical specs/plans in `docs/superpowers/`, plus `docs/dashboard-hub-current-state.md`, `docs/email-notifications.md`, and `docs/diagrams/erd.md`.
- **Not on hand — must not be fabricated:** testimonials, named customer schools, usage or savings benchmarks, press coverage, or production metrics. There is no DESIGN.md yet; the incumbent CSS, tokens, and components are the current visual authority until one is written.
- README.md is still the stock create-next-app boilerplate and is not product evidence.

## Product Principles

1. **One request, one journey.** Documents, payment, and pickup belong to a single trackable request under one reference number. A student should never need a second channel to learn where their request stands.
2. **The registrar sets the gates.** Staff control which documents exist and cost what, which pickup dates are open, and when a request advances. Student actions (booking, rescheduling) operate inside those gates; completion requires payment `Paid`.
3. **Show the reason, not just the status.** Rejections carry a reason, payment failures carry a failure reason, and every payment transition leaves an audit event. Opaque states are a defect.
4. **Built for the phone in the student's pocket and the desktop on the registrar's desk.** The two audiences have different primary devices; neither flow should be a shrunk version of the other.
5. **Demo-honest, deployment-ready.** Demo data supports rehearsal (seeded accounts, requests at every stage) without pretending to be a live school's records, fees, or customers.

## Accessibility & Inclusion

- **WCAG 2.2 AA is a required standard for this product** (confirmed 2026-12-10). Future UI work must meet it: keyboard operability and visible focus, labelled controls and landmarks, sufficient contrast, and status conveyed in text rather than colour alone.
- The existing implementation already leans this way — semantic landmarks and `aria-labelledby` on landing sections, `aria-current="step"` on progress indicators, `aria-live` on lookup results, labelled filters and icon buttons — but that is current practice, not audited compliance. No conformance audit has been run yet.
- The student flow must work at phone width; touch targets and one-handed use are part of the inclusion requirement, not polish.
