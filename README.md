<div align="center">

<img src="src/app/favicon.svg" alt="OneClickCredentials logo" height="64" />

# OneClickCredentials

Request school documents online — pay, book a pickup, and track everything under one reference number, no registrar queue required.

[Overview](#overview) • [Features](#features) • [Tech stack](#tech-stack) • [Getting started](#getting-started) • [Scripts](#scripts) • [Environment variables](#environment-variables) • [Project structure](#project-structure) • [Deployment](#deployment) • [Documentation](#documentation)

</div>

## Overview

OneClickCredentials lets a student request official school documents (e.g. Transcript of Records, Diploma, Certificate of Enrollment, Good Moral certificate) in **a single multi-document request**, pay for it online or in cash at pickup, book a pickup slot on a date the registrar has opened, and follow the whole request — submission, processing, readiness, payment, pickup, completion or rejection — by its reference number (`OCC-YYYY-####`).

The core idea: **one request, one journey**. Documents, payment, and pickup belong to a single trackable unit, and the student is notified at every transition instead of repeatedly visiting the registrar's office just to ask for a status update. Registrar staff work the same queue from an admin dashboard — processing requests, confirming payments, and opening/closing pickup dates.

> [!NOTE]
> This project originated as a capstone defense/demo build. Seed data (accounts, document types, prices) is illustrative demo data for rehearsal — it is not any real school's records or fee schedule.

## Features

**For students**

- Account sign-up/sign-in (email + password, Google sign-in, email OTP, two-factor authentication)
- Three-step onboarding: personal details → school details → review
- Multi-document requests with reference numbers and a duplicate-submit guard
- Payment choice: online via **Xendit** hosted checkout (GCash, Maya, QR Ph) or **cash at pickup**
- Pickup booking on registrar-opened dates from today through 30 days ahead. Same-day AM closes at noon and PM at 5 PM (Manila time). Students can reschedule or cancel.
- Transactions tracker, in-app notification bell (polling, mark read), and transactional email at booking and status changes

**For registrar staff (admins)**

- Dashboard inbox: global lookup, a five-request work preview ranked by pickup urgency and checkout exceptions, AM/PM readiness and cash-due counts, recent activity, and a status breakdown
- Process, complete, or reject requests row by row (rejections carry a reason; completion requires payment `Paid`)
- Manage document types and prices (activate/deactivate)
- Review checkout exceptions separately from routine pending payments; mark cash paid after receipt and record refunds completed manually in Xendit
- Manage appointments and open/close pickup dates
- Account management, including a separate superadmin area

On a demo database, run `npm run seed` followed by `npm run demo:states` to
populate the dashboard with fictional requests, today’s Manila pickup slots,
an unresolved earlier booking, and checkout examples.
See the [desktop](docs/screenshots/admin/registrar-work-queue-desktop.png) and
[narrow-screen](docs/screenshots/admin/registrar-work-queue-mobile.png) previews.

## Tech stack

| Layer        | Technology                                                                                                 |
| ------------ | ---------------------------------------------------------------------------------------------------------- |
| Framework    | [Next.js 16](https://nextjs.org) (App Router, Turbopack) + React 19                                        |
| Language     | TypeScript (strict mode)                                                                                   |
| Styling / UI | Tailwind CSS 4, shadcn/ui (Radix UI), Lucide icons                                                         |
| Database     | PostgreSQL via [Prisma 7](https://www.prisma.io) (runtime through Prisma Accelerate)                       |
| Auth         | [Better Auth](https://www.better-auth.com) — email/password, Google/Facebook OAuth, OTP, 2FA, admin plugin |
| Payments     | Xendit hosted checkout + webhooks (cash at pickup also supported)                                          |
| Email        | Resend + React Email templates                                                                             |
| Uploads      | Profile images: UploadThing by default, authenticated Cloudinary opt-in (max 4 MB)                       |
| Testing      | Vitest (offline unit tests, no database required)                                                          |

## Getting started

### Prerequisites

- **Node.js ≥ 20.9.0** (22 LTS or 24 LTS recommended — required by Next.js 16)
- **npm** (bundled with Node; this repo uses `package-lock.json`)
- **PostgreSQL 15+**, via Prisma Accelerate or the PostgreSQL driver
- **Git**

> [!TIP]
> Machine specs for each role are in [docs/system-requirements.md](docs/system-requirements.md) — minimum vs. recommended hardware for end-users, developers, and servers.

### Run locally

```bash
git clone https://github.com/julesuuu/OneClickCredentials.git
cd OneClickCredentials
npm install                 # installs deps and runs `prisma generate`
cp .env.example .env.local  # then fill in your values (see below)
npx prisma db push          # create the schema in your database
npm run dev                 # http://localhost:3000
```

Optionally load demo data (idempotent — safe to re-run):

```bash
npm run seed
```

> [!IMPORTANT]
> Testing Xendit checkout locally requires HTTPS return/webhook URLs. Either deploy to a staging URL, or tunnel your dev server (e.g. `cloudflared tunnel --url http://localhost:3000`) and set `NEXT_PUBLIC_BASE_URL` to the HTTPS origin. Plain `localhost` works fine when you are not testing checkout.

## Scripts

| Command                        | Description                                      |
| ------------------------------ | ------------------------------------------------ |
| `npm run dev`                  | Start the development server on port 3000        |
| `npm run build`                | Production build                                 |
| `npm run start`                | Start the production server                      |
| `npm run lint`                 | Run ESLint                                       |
| `npm test`                     | Run the Vitest unit test suite                   |
| `npm run test:watch`           | Run tests in watch mode                          |
| `npm run seed`                 | Seed demo accounts, profiles, and document types |
| `npm run bootstrap:superadmin` | Create/promote the first superadmin account      |
| `npm run email:preview`        | Preview React Email templates locally            |

## Environment variables

Copy `.env.example` to `.env.local`. You only need the **required** group to run the app locally; the rest unlock specific features.

| Variable(s)                                            | Required            | Purpose                                           |
| ------------------------------------------------------ | ------------------- | ------------------------------------------------- |
| `DATABASE_MODE`                                        | Optional            | `accelerate` (default) or `postgres`              |
| `DATABASE_URL`                                         | Accelerate          | Prisma Accelerate URL                             |
| `PG_DATABASE_URL`                                      | Postgres mode       | PostgreSQL runtime URL; use a pooled endpoint on Vercel |
| `DIRECT_URL`                                           | Migrations          | Direct PostgreSQL URL for Prisma CLI              |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`                | Yes                 | Auth secret and app origin                        |
| `NEXT_PUBLIC_BASE_URL`                                 | Yes                 | Public app URL (HTTPS origin when testing Xendit) |
| `RESEND_API_KEY`, `EMAIL_*`                            | For email flows     | Transactional email via Resend                    |
| `XENDIT_SECRET_KEY`, `XENDIT_WEBHOOK_TOKEN`            | For online payments | Xendit checkout and webhooks                      |
| `PROFILE_PHOTO_PROVIDER`                               | No                  | `uploadthing` (default), `cloudinary`, or `disabled` |
| `UPLOADTHING_TOKEN`                                    | UploadThing mode    | Profile-image uploads                             |
| `CLOUDINARY_URL`                                       | Cloudinary mode     | Server-only `cloudinary://API_KEY:API_SECRET@CLOUD_NAME` |
| `CLOUDINARY_ENVIRONMENT`                               | Cloudinary mode     | Must match `production`, `preview`, `development`, or `local` |
| `GOOGLE_CLIENT_ID/SECRET`, `FACEBOOK_CLIENT_ID/SECRET` | No                  | Optional social sign-in                           |

### Trying PostgreSQL on a preview

In Vercel, scope `DATABASE_MODE=postgres` and
`PG_DATABASE_URL` to the preview branch, using a pooled PostgreSQL URL for an
isolated test database. For production, verify the database identity before
enabling the same mode. Keep `DATABASE_URL` available for rollback. The runtime
maps `db.prisma.io` to `pooled.db.prisma.io` using the same credentials.
Within a transaction, the adapter queues SQL statements per connection because
Prisma can dispatch nested reads concurrently. Remote
connections verify the TLS certificate and hostname. Each client pool allows
four connections, with five-second connection and idle timeouts. Check total
connection usage across instances before expanding the rollout.

Redeploy to apply mode changes. To roll back, set `DATABASE_MODE=accelerate`
and redeploy. The app never retries a failed operation on another connection.
For local PostgreSQL, set `DATABASE_MODE=postgres`, `PG_DATABASE_URL` and
`DIRECT_URL` in your local environment. The Prisma CLI still uses `DIRECT_URL`
or falls back to `DATABASE_URL`.

### Testing Xendit checkout

Set `NEXT_PUBLIC_BASE_URL` to the exact origin students use, including scheme
and port. Checkout rejects form submissions from other origins.

If Maya’s hosted **Proceed to Pay** simulator shows a JSON error, check the
transaction in Xendit test mode first. If it is still unpaid and you have its
`pr-…` payment request ID, you can use Xendit’s
[test simulation API](https://docs.xendit.co/apidocs/simulate-payment-test-mode)
from a local terminal with a development key in `.env.local`:

```sh
node --env-file=.env.local scripts/simulate-xendit.mjs <payment-request-id> <amount-in-pesos>
```

Replace both placeholders with the original test request ID and exact amount.
The checkout session ID and OneClick payment ID won’t work. A `PENDING`
response means Xendit queued the simulation. Check webhook delivery and
refresh the request’s payment status before retrying.

## Project structure

```
src/
├── app/
│   ├── (student)/        # Student dashboard and request flow
│   ├── (admin)/          # Registrar/admin area
│   ├── (superadmin)/     # Superadmin account management
│   ├── (legal)/          # Privacy policy, terms, data protection
│   ├── auth/             # Authentication pages
│   ├── account/          # Account settings
│   └── api/              # API routes (auth, UploadThing, Xendit webhooks)
├── components/
│   ├── landing/          # Public landing page sections
│   ├── dashboard/        # Student dashboard UI
│   ├── emails/           # React Email templates
│   ├── notifications/    # Notification bell and lists
│   ├── appointments/     # Pickup booking UI
│   ├── upload/           # UploadThing helpers
│   ├── providers/        # Theme and auth providers
│   └── ui/               # shadcn/ui primitives
├── hooks/                # Custom React hooks
├── lib/                  # Auth, payments, email, notifications, domain rules (+ tests)
└── generated/prisma/     # Generated Prisma client

prisma/
├── schema.prisma         # Database schema
├── migrations/           # Migration history
└── seed.ts               # Demo seed data
```

## How a request flows

`Pending → Processing → Ready → Completed` (or `Rejected`, with a reason) · payment tracked separately as unpaid/paid per request — a request can only complete once its payment is `Paid`. Pickup can only be booked on dates an admin has opened, and booking a pickup does not imply the documents are ready yet. See [docs/diagrams/request-lifecycle.md](docs/diagrams/request-lifecycle.md) and [docs/diagrams/payment-flow.md](docs/diagrams/payment-flow.md) for the full diagrams.

## Deployment

The recommended production topology is fully managed — no physical server to maintain:

- **App hosting:** Vercel (Next.js, with Analytics + Speed Insights)
- **Database:** managed PostgreSQL (e.g. Neon) via Prisma Accelerate
- **Payments:** Xendit · **Email:** Resend · **Profile photos:** UploadThing or authenticated Cloudinary

Set all secrets as environment variables on the host (never commit them), use an HTTPS origin in `NEXT_PUBLIC_BASE_URL`, and point a custom domain at the deployment. Full minimum/recommended sizing for managed and self-hosted (VPS) options is in [docs/system-requirements.md](docs/system-requirements.md#3-production--server-deployment).

## Documentation

| Document                                                   | Contents                                                        |
| ---------------------------------------------------------- | --------------------------------------------------------------- |
| [docs/system-requirements.md](docs/system-requirements.md) | Minimum/recommended requirements: end-users, developers, server |
| [docs/diagrams/](docs/diagrams/)                           | ERD, data-flow, request-lifecycle and payment-flow diagrams     |
| [docs/email-notifications.md](docs/email-notifications.md) | Email templates and notification behavior                       |
| [docs/screenshots/](docs/screenshots/)                     | Student and admin UI screenshots                                |
| [PRODUCT.md](PRODUCT.md)                                   | Product definition: users, journeys, principles, constraints    |
| [DESIGN.md](DESIGN.md)                                     | Design system and visual rules                                  |
| [AGENTS.md](AGENTS.md)                                     | Development guidelines for working in this codebase             |

[![Architecture diagram of julesuuu/oneclickcredentials](https://gitdiagram.com/julesuuu/oneclickcredentials/diagram.png)](https://gitdiagram.com/julesuuu/oneclickcredentials?utm_source=readme&utm_medium=picture)

[![Architecture diagram](https://gitdiagram.com/diagram-badge.svg)](https://gitdiagram.com/julesuuu/oneclickcredentials?utm_source=readme&utm_medium=badge)
