# System Requirements — OneClickCredentials

OneClickCredentials is a **hosted web application** (Next.js 16 + PostgreSQL).
End-users do **not** install anything — they use a browser. The heavier
requirements apply only to developer machines that run/build the code, and to
the production server (which, in the recommended setup, is managed hosting —
not a physical PC in the school).

This document covers all three audiences:

1. [End-users](#1-end-users-students--registrar-staff) — students and staff using the live site
2. [Developers](#2-developers-running-the-code-locally) — running/building this repository locally
3. [Production / server](#3-production--server-deployment) — hosting the live system

> Specs below are guidance based on the current stack (`package.json`:
> Next.js 16.2, React 19, TypeScript 5, Prisma 7, Better Auth 1.5,
> PostgreSQL, Xendit, Resend, and a profile-photo provider). They are **minimums to run**,
> not guarantees of speed on aging hardware — browser and build tooling grow
> heavier over time, so the **Recommended** column is the safer purchase target.

---

## 1. End-Users (Students & Registrar Staff)

Anyone with a modern browser can use the system: create an account, request
documents, pay online (Xendit) or in cash at pickup, book a pickup slot, and
track the request. No installation, no admin rights on the PC required.

### Hardware

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| **CPU** | Dual-core, ~2.0 GHz (e.g. Intel Core i3 / AMD equivalent or newer) | Quad-core modern CPU (Intel i5 / Ryzen 5 10th-gen class or newer, Apple M1 or newer) |
| **RAM** | 4 GB | 8 GB or more |
| **Storage** | ~1 GB free (browser cache only — nothing is installed) | 2 GB+ free |
| **Display** | 1280 × 720, or a phone/tablet ≥ 360 px wide (layout is responsive/mobile-first) | 1920 × 1080 |
| **Graphics** | Integrated graphics is sufficient | Integrated graphics is sufficient (no GPU required) |
| **Network** | Stable broadband / LTE, **≥ 5 Mbps** | **≥ 10 Mbps** |
| **Peripherals** | Keyboard/mouse or touchscreen | — |

Optional: a camera/scanner if the user needs to digitize a photo or document
for upload (profile photos are limited to **one image, max 4 MB**), and a
printer if the user wants a paper copy of a claim pass or
confirmation email. Neither is required to use the system.

### Software

| Requirement | Details |
|-------------|---------|
| **Operating system** | Windows 10/11, macOS 12+, Android 9+, or iOS 15+ — any OS that runs a supported browser |
| **Browser** | Current or previous two versions of **Google Chrome, Microsoft Edge, Mozilla Firefox, or Safari**. Any Chromium-based browser (Brave, Arc, etc.) also works |
| **JavaScript & cookies** | **Enabled** — required for sign-in sessions, the request form, file upload, and payment redirect |
| **Email account** | Required — used for sign-up/sign-in verification, password reset, and request/payment/pickup notifications (sent via Resend) |
| **Payment (optional)** | To pay online: GCash, Maya/other e-wallets, debit/credit card, or QR Ph via the **Xendit** hosted checkout — or simply choose **cash at pickup** and bring payment in person |

### Notes for end-users

- **Internet is required at all times** — the app, database, payments, and
  emails are all online services. Offline use is not supported.
- A phone is fully usable (requests, tracking, payment), which covers most
  student access. A desktop/laptop is more comfortable for the multi-step
  request form and document uploads.
- Below-minimum devices (e.g. 2 GB RAM phones/PCs with many tabs open) will
  still often load the site, but pages, uploads, and the Xendit checkout may
  be slow or fail — that is the practical reason for the 4 GB / 8 GB lines.

---

## 2. Developers (Running the Code Locally)

For anyone cloning this repository to develop, test, or build it. This is a
standard Next.js + PostgreSQL development setup.

### Hardware

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| **CPU** | Dual-core, ~2.0 GHz | Quad-core or better (8 threads) — noticeably faster `next build`, Prisma generate, and test runs. Intel i5/Ryzen 5 class or Apple M-series |
| **RAM** | **8 GB** (system total) | **16 GB** |
| **Storage** | **5 GB free** | **10–15 GB free** (see breakdown below) |
| **Graphics** | Integrated graphics | Integrated graphics (no GPU needed) |
| **Display** | 1280 × 720 | 1920 × 1080 or higher (IDE + browser side by side) |
| **Network** | Broadband for `npm install` and API/test traffic | Broadband, 10 Mbps+ |

**Why 8 GB RAM minimum?** A local session simultaneously runs the Next.js dev
server (Turbopack), the TypeScript server in your IDE, and PostgreSQL.
4 GB machines will swap/OOM during `npm run build`. The production build
alone can use ~2–4 GB.

**Storage breakdown (measured on this repo):** source + Prisma migrations ≈ 70 MB,
`node_modules/` ≈ 1.4 GB, and `.next/` (dev/build output and cache) typically
grows to several GB — hence 5 GB minimum, 10–15 GB recommended free space.

### Software (required)

| Software | Minimum | Recommended | Notes |
|----------|---------|-------------|-------|
| **Node.js** | **≥ 20.9.0** (required by Next.js 16) | **22 LTS or 24 LTS** | `@types/node` in this repo targets Node 20 |
| **npm** | Bundled with Node (npm 10+) | npm bundled with Node LTS | `package-lock.json` is committed — use npm, not yarn/pnpm |
| **Git** | Any recent version | Latest stable | For cloning and version control |
| **PostgreSQL** | **15+** | **16 or 17** | Or a hosted dev database (e.g. Neon) via `DATABASE_URL` — no local install needed. Docker Desktop is an alternative way to run Postgres |
| **OS** | Windows 10/11, macOS 12+, or a modern Linux distro | Same — any supported LTS desktop OS | The dev server itself is platform-agnostic |

Optional but useful: VS Code (with the repo's ESLint/TypeScript setup),
Docker (only if you prefer containerized PostgreSQL), and a tunnel tool such
as Cloudflare Tunnel **only** when testing Xendit checkout locally (Xendit
requires HTTPS return/webhook URLs).

### Accounts, API keys & environment variables

The app talks to third-party services. Copy `.env.example` to `.env.local`
and fill in real values. Set at least the **required** group to run locally:

| Variable(s) | Required? | Purpose |
|-------------|-----------|---------|
| `DATABASE_URL` (+ `DIRECT_URL` for migrations) | **Yes** | PostgreSQL connection (Prisma; runtime uses Prisma Accelerate) |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | **Yes** | Authentication secret + app origin (`http://localhost:3000`) |
| `NEXT_PUBLIC_BASE_URL` | **Yes** | Public app URL (use an HTTPS tunnel origin when testing Xendit checkout) |
| `RESEND_API_KEY`, `EMAIL_*` | For email flows | Transactional email via Resend + React Email |
| `XENDIT_SECRET_KEY`, `XENDIT_WEBHOOK_TOKEN` | For online payments | Xendit hosted checkout + webhooks (test keys work locally) |
| `CLOUDINARY_URL`, `CLOUDINARY_ENVIRONMENT` | For photo uploads | Authenticated Cloudinary by default. Legacy UploadThing requires `PROFILE_PHOTO_PROVIDER=uploadthing` and `UPLOADTHING_TOKEN`. |
| `GOOGLE_CLIENT_ID/SECRET`, `FACEBOOK_CLIENT_ID/SECRET` | **No** (optional) | Social sign-in providers |

Developer accounts needed only for the features above: Resend, Xendit
(test mode), a profile-photo provider, and optionally Google/Facebook OAuth apps. A
plain local run (UI, auth, database, tests) needs no paid accounts.

### Ports used locally

| Port | Service |
|------|---------|
| `3000` | Next.js dev server (`npm run dev`) |
| `5432` | PostgreSQL (default; only if running a local database) |

### Quick start (after meeting the requirements above)

```bash
npm install        # installs deps; postinstall runs `prisma generate`
cp .env.example .env.local   # then fill in DATABASE_URL + BETTER_AUTH_*
npx prisma db push # or `npx prisma migrate deploy` for migrations
npm run dev        # http://localhost:3000
npm test           # Vitest unit tests (offline — no database required)
npm run build      # production build
```

---

## 3. Production / Server Deployment

### Recommended: managed hosting (no physical server to buy)

The production architecture this codebase is built for runs entirely on
managed services, so **the school does not need to buy or maintain a server
PC**. Each layer is hosted:

| Layer | Service in use | What it replaces |
|-------|----------------|------------------|
| App hosting (Next.js) | **Vercel** (includes Analytics + Speed Insights) | The web server |
| Database | **Managed PostgreSQL** (e.g. Neon) accessed via Prisma Accelerate | The database server |
| Payments | **Xendit** hosted checkout + webhooks | Payment processing |
| Email | **Resend** (React Email templates) | The mail server |
| File uploads | **UploadThing or authenticated Cloudinary** (profile images) | Local file storage |

**Minimum viable production footing:** free/tier-entry plans on each service
can run a school-scale pilot (small user counts, test/low transaction
volume). **Recommended for a real school rollout:** paid/entry team plans
(Vercel Pro-class hosting, a PostgreSQL instance with ≥ 10 GB storage and
daily backups, production Xendit and Resend accounts) so that build limits,
database storage, and email/payment quotas have headroom as usage grows.
Exact plan limits change over time — confirm current tiers with each vendor
before procurement; the *application* itself imposes no server hardware
requirements in this topology.

Requirements that still apply regardless of plan:

- **HTTPS is mandatory** in production — Xendit checkout return URLs and
  Better Auth require it (`NEXT_PUBLIC_BASE_URL` must be the HTTPS origin).
- Secrets (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `XENDIT_SECRET_KEY`,
  `RESEND_API_KEY`, `UPLOADTHING_TOKEN`, …) are set as environment variables
  on the host — never committed to the repository.
- A **custom domain** (e.g. `credentials.<school>.edu.ph`) with DNS pointed at
  the host is recommended for registrar-facing use.

### Alternative: self-hosted server (single VPS / on-prem)

If the school insists on hosting on its own machine/VPS instead of Vercel +
managed services, run the same stack on one Linux server:

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| **CPU** | 2 vCPU | 4 vCPU |
| **RAM** | **4 GB** (build off-server or in CI — see note) | **8 GB** |
| **Storage** | 25 GB SSD (OS + app + logs) | 50 GB+ SSD, plus separate/backup storage for the database |
| **OS** | Ubuntu 22.04 LTS (64-bit) or any current LTS Linux | Ubuntu 24.04 LTS |
| **Runtime** | Node.js ≥ 20.9 (22/24 LTS recommended) + npm | Node.js 22/24 LTS |
| **Database** | PostgreSQL 15+ | PostgreSQL 16/17, tuned `max_connections` for Prisma |
| **Network** | 10 Mbps+ unmetered-ish bandwidth, static IP or domain | 25 Mbps+, static IP/domain |
| **TLS** | HTTPS certificate (e.g. Let's Encrypt) — **required** for Xendit/Better Auth | Same, with auto-renewal |
| **Reverse proxy** | Nginx or Caddy in front of the app on port 443 → app on port 3000 | Caddy/Nginx with automatic HTTPS |

Notes for self-hosting:

- `npm run build` is memory-hungry: on a 4 GB machine it may need swap.
  Prefer building in CI/on a dev machine and deploying the build, or give the
  server 8 GB.
- Uploaded files go to the configured external photo provider and emails/payments are external, so
  server disk grows mainly with **logs and the database**, not with uploads.
  Database rows (users, requests, payments, sessions) are small; a few GB of
  PostgreSQL holds a large school population. Budget ~10 GB to start and
  grow by monitoring.
- You are responsible for OS patching, database backups, firewalling
  (only 443 public; PostgreSQL 5432 **not** exposed to the internet unless
  tunneled/allow-listed), and uptime — the trade-off vs. managed hosting.

---

## Summary Table

| Audience | CPU | RAM | Storage | Software essentials |
|----------|-----|-----|---------|---------------------|
| **End-user — minimum** | Dual-core 2.0 GHz | 4 GB | 1 GB free (browser cache) | Modern Chrome/Edge/Firefox/Safari, JS + cookies, email, 5 Mbps internet |
| **End-user — recommended** | Quad-core modern | 8 GB | 2 GB+ free | Same, 10 Mbps+ internet |
| **Developer — minimum** | Dual-core 2.0 GHz | 8 GB | 5 GB free | Node ≥ 20.9, npm, Git, PostgreSQL 15+ (or hosted DB), broadband |
| **Developer — recommended** | Quad-core / 8 threads | 16 GB | 10–15 GB free | Node 22/24 LTS, PostgreSQL 16/17, VS Code (optional) |
| **Server (self-hosted) — minimum** | 2 vCPU | 4 GB | 25 GB SSD | Ubuntu 22.04+, Node 22/24 LTS, PostgreSQL 15+, Nginx/Caddy + HTTPS |
| **Server (self-hosted) — recommended** | 4 vCPU | 8 GB | 50 GB+ SSD | Ubuntu 24.04 LTS, Node 22/24 LTS, PostgreSQL 16/17 + backups |
| **Server (managed, recommended)** | — (hosted) | — (hosted) | — (hosted) | Vercel + managed PostgreSQL + Xendit + Resend + UploadThing or authenticated Cloudinary, HTTPS custom domain |

---

*Last reviewed against `package.json` / `package-lock.json` (Next.js 16.2.4 —
Node ≥ 20.9.0), `prisma/schema.prisma`, and `.env.example`. Re-check this
document whenever major dependencies (Next.js, React, Prisma) are upgraded.*
