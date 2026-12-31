# Sky Vision Infra & Developers — Full-Stack Web App

Public marketing site + membership/sponsor/referral program content, with secure
Admin and Member portals backed by PostgreSQL (via Prisma).

Stack: Node.js/Express + PostgreSQL + Prisma (TypeScript) backend; React + Vite +
TypeScript + Tailwind CSS frontend.

## Project layout

```
sky-vision-infra/
  docker-compose.yml   Postgres service for local dev
  server/               Express API (TypeScript, Prisma)
  client/               React + Vite + TypeScript + Tailwind frontend
```

## Prerequisites

- Node.js 18+
- Docker Desktop (for local Postgres) — or your own Postgres instance

## Setup (from a clean checkout)

```bash
# 1. From the repo root: start Postgres
docker compose up -d

# 2. Configure environment files
copy server\.env.example server\.env
copy client\.env.example client\.env
# Edit server/.env if you changed DB credentials/ports; the defaults match docker-compose.yml.

# 3. Install dependencies for the root, server, and client
npm run install:all

# 4. Create the database schema
npm run db:migrate
# (equivalent to: cd server && npx prisma migrate dev --name init)

# 5. Seed reference data + demo admin/members
# Set SEED_ADMIN_PASSWORD in server/.env first (at least 12 characters).
npm run db:seed
# (equivalent to: cd server && npx prisma db seed)
# Seeded credentials are not printed. The admin password is the value of
# SEED_ADMIN_PASSWORD; demo accounts require an admin password reset.

# 6. Run both apps together
npm run dev
# Server: http://localhost:4000   Client: http://localhost:5173
```

The root, server, and client `package-lock.json` files are committed. The install
script uses `npm ci` for each package so builds use the locked dependency versions
without rewriting lockfiles.

In development, the API allows HTTP origins on `localhost`, `127.0.0.1`, or
`[::1]` on any port, so Vite's fallback port works when its default is busy.
Production CORS remains restricted to the exact `CLIENT_ORIGIN` value.

## Login

- **Admin**: `userId: admin`, with the password configured as
  `SEED_ADMIN_PASSWORD` before running the development seed. The seed is
  disabled in production and requires a unique password of at least 12 chars.
- **Members log in with their memberCode as the userId** (e.g. `SVI000001`),
  not a separate username. Every member is created with a random, one-time
  temporary password. When an admin uses **Add Member**, the temp password is
  shown once in a success dialog — it is never stored in plaintext or logged,
  and cannot be retrieved again after that dialog is dismissed (an admin would
  need to reset it via the database / a future "reset password" feature).
  The seed script creates 3 demo members (`SVI000001`, `SVI000002`,
  `SVI000003`). Their passwords are random and are not printed; reset them
  through the admin UI before use.

## Key scripts

| Command | What it does |
|---|---|
| `npm run dev` (root) | Runs server + client concurrently |
| `npm run db:migrate` (root) | `prisma migrate dev` in `server/` |
| `npm run db:migrate:deploy` (root) | Applies committed migrations with `prisma migrate deploy` |
| `npm run db:seed` (root) | `prisma db seed` in `server/` |
| `npm run db:generate` (root) | `prisma generate` in `server/` |
| `npm run build` (root) | Runs `npm ci` for root/server/client, then builds server and client |

## Production deployment on GoDaddy Node.js Hosting

This project uses GoDaddy's Node.js Hosting GitHub deployment. The app now has
root-level `build` and `start` scripts, compiles the API and client, and serves
the React build from the Express app. Deploy it as one app on
`https://skyvisioninfra.com`; API requests use the same origin at `/api`.

GoDaddy's **Root path** setting controls a URL prefix, not the repository
working directory. Keep it blank to serve the app at the domain root. Do not set
it to `/server`.

Configure production values under the app's **Settings → Environment Variables**. Never
commit production values to `.env` files:

| Name | Production value |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Neon pooled PostgreSQL URL (hostname includes `-pooler`); URL-encode reserved credential characters |
| `DATABASE_URL_UNPOOLED` | Neon direct PostgreSQL URL for Prisma CLI migrations; URL-encode reserved credential characters |
| `JWT_SECRET` | A newly generated, long, random secret |
| `JWT_EXPIRES_IN` | `15m` (or your chosen short-lived token policy) |
| `CLIENT_ORIGIN` | `https://skyvisioninfra.com` |
| `COOKIE_SECURE` | `true` in production (production always forces secure cookies) |
| `CONTACT_FORM_RECIPIENT_EMAIL` | Inbox for contact-form submissions (required) |
| `ADMIN_RECOVERY_EMAIL` | Inbox for admin password-recovery messages (required for recovery email) |
| `WHATSAPP_ACCESS_TOKEN` | Secret system-user access token with `whatsapp_business_messaging` permission |
| `WHATSAPP_PHONE_NUMBER_ID` | Phone Number ID for your business number registered in WhatsApp Cloud API |
| `WHATSAPP_API_VERSION` | `v27.0` |
| `WHATSAPP_TEMPLATE_NAME` | Approved credential template name, default `member_credentials` |
| `WHATSAPP_TEMPLATE_LANG` | Exact approved template language code, default `en_US` |
| `WHATSAPP_DEFAULT_COUNTRY_CODE` | Default recipient country calling code, default `91` |
| `R2_ACCOUNT_ID` | Cloudflare account ID for the R2 S3-compatible endpoint |
| `R2_ACCESS_KEY_ID` | R2 API token access key ID |
| `R2_SECRET_ACCESS_KEY` | Matching R2 API token secret |
| `R2_BUCKET` | Exact name of the private R2 bucket |
| `R2_REGION` | `auto` |

Associate photos are converted to WebP and stored in the private R2 bucket.
The API issues five-minute signed read URLs only after authentication and
authorization; do not enable public bucket access. Set the R2 values as GoDaddy
hosting secrets, then rebuild and publish the app.
The app's Content Security Policy permits images only from the configured R2
bucket origin in addition to same-origin and data images.
Deleting an associate also deletes their R2 photo; if photo deletion fails,
the associate deletion is cancelled.

### WhatsApp Business messaging

Credential messages are sent through the WhatsApp Cloud API from the business
phone number represented by `WHATSAPP_PHONE_NUMBER_ID`. In Meta Business
settings, add and register your business number with a WhatsApp Business
Account, create an approved `member_credentials` template with two body text
parameters (login ID and temporary password), and create a system-user access
token with `whatsapp_business_messaging` permission. Store the token as a
hosting secret; do not put it in source control or paste it into chat. The
recipient must have opted in to receive WhatsApp messages from your business.
For local testing, put the same variables in `server/.env`. The app defaults to
Graph API `v27.0`; Meta lists it as the latest Graph API version.

associates can download their own single-sided portrait CR80-size ID card PDF
from **My Profile**; admins can download a card from an associate's detail page. Cards
include the associate photo (or initials fallback), name, code, phone, rank,
status, joining date, company address (PD Mall, Padrauna, Kushinagar, UP),
company website (https://skyvisioninfra.com), company phone numbers
(9838156555 and 7408787288), company branding, and a QR code containing only
the associate code. Downloads are authenticated and are not cached.

Transactional emails use GoDaddy Node.js Hosting's built-in loopback email
gateway; the app does not connect to SMTP directly and has no Nodemailer
dependency. Set `CONTACT_FORM_RECIPIENT_EMAIL` and `ADMIN_RECOVERY_EMAIL` in
the GoDaddy hosting environment-variable settings. The contact form saves
submissions to the database, emails the configured inbox, and sends a
confirmation to the address entered by the visitor. The submission remains
saved if delivery fails; the API returns a generic error without exposing
gateway diagnostics. The email gateway is available only in the GoDaddy
Node.js Hosting runtime, so email sending does not work when running the app
locally.

GoDaddy provides the assigned `PORT`. The root `build` script clean-installs
dependencies from the root, server, and client lockfiles, then builds both apps.
The root `start` script runs the compiled API. Configure GoDaddy's start command
as `npm start`, not `npm run dev`. Build tools are listed as production
dependencies so they are available in GoDaddy's build environment.

The API uses Prisma's Neon serverless adapter with the pooled `DATABASE_URL`;
Prisma CLI migration commands use `DATABASE_URL_UNPOOLED` through the schema's
`directUrl`. Set both values in the hosting secrets before publishing. The app
exits at startup if `DATABASE_URL` is missing. Rebuild and republish after
changing the Prisma schema or dependencies so the generated client and runtime
packages match. The local seed script continues to use the PostgreSQL `pg`
adapter, so it can seed a standard PostgreSQL database during development.

The server writes rotating request logs to `server/logs/access.log` and
application/database startup events and errors to
`server/logs/application.log` (14 daily files are retained). Ensure the hosting
runtime can write to `server/logs`; these files are server-side diagnostics and
must not be served publicly or committed with customer data.

### Database safety

The current Prisma schema is newer than the original checked-in migration.
Committed additive migrations add the missing `mustChangePassword`, `phone`,
and `email` columns, the `Commission` table, and the nullable `profilePhotoKey`
column used by associate photos. The associate ledger migration seeds an opening
credit from each existing associate's current `bookingAmount`; every new
associate receives an opening ledger entry at creation, including a zero-balance
entry when `bookingAmount` is zero. Later edits to `bookingAmount` do not change
the ledger, and associates with ledger entries cannot be physically deleted.
These migrations do not replace inspecting the target database.

- Take and verify a fresh database backup first.
- Confirm the database is the one used by this app and that the original
  `20260921105317_init` migration is recorded as applied in
  `_prisma_migrations`. If migration history is missing, the schema differs,
  or Prisma reports drift, stop and reconcile the database before deploying.
- Only after that verification, run `npm run db:migrate:deploy` from the
  repository root. Do not run a database migration from the Hosting preview
  unless the database backup and migration history have been checked.
- Do **not** run `prisma migrate dev`, `prisma db push`, `migrate reset`, or
  `npm run db:seed` against production. The seed script creates demo accounts
  and is explicitly disabled when `NODE_ENV=production`.

### Smoke-test

- Confirm `https://skyvisioninfra.com/health` returns `{"status":"ok"}`.
- Open `https://skyvisioninfra.com`, test login with an existing non-demo
  account, and verify authenticated API requests work over HTTPS.
- Check the app logs if the health check or login fails. Do not paste secrets
  or database connection strings into logs or support messages.

### Production data-protection warning

Member Aadhaar and PAN values are stored in the database. Although list
responses mask these values, that does not encrypt the stored data. Before
launching with real member data, confirm your legal and security requirements,
restrict database access, and plan appropriate encryption, backups, retention,
and incident-response controls.

## Security notes

- JWT is issued on login and stored as an httpOnly cookie; a separate,
  readable CSRF cookie is echoed back as a header on state-changing requests
  (double-submit CSRF pattern).
- Login and contact submission throttles use PostgreSQL-backed counters. Audit
  records include actor name/member code, IP, approximate location, and user
  agent; they are admin-readable and retained for one year. They are not tamper-proof
  against database or host administrators; production deployments needing that
  guarantee must forward them to independently controlled append-only storage.
- Aadhaar/PAN numbers are stored in full but masked (`XXXX-XXXX-1234`) in
  every API response used by list/dashboard views — masking is centralized
  in `server/src/services/memberSerializer.ts` / `server/src/utils/mask.ts`.
- Member codes (`SVI000001`, …) are generated server-side inside a database
  transaction against a counter row — the client never supplies or influences
  the code.
- The Commission Plan page includes a prominent disclaimer: commissions are
  **not guaranteed income** and are subject to eligibility, qualifying
  activity, and the company's compensation-plan terms.

## Known gaps / TODOs

- No automated test suite (unit/integration/e2e) yet.
- No password-reset/forgot-password flow for members (admin re-provisioning
  only).
- Property listings are managed from the admin Properties page. Configure the
  existing Cloudflare R2 settings to enable property image uploads.
- No pagination caching / infinite-scroll optimizations — pagination is
  simple offset-based.
- Login and contact-form rate limits use shared PostgreSQL counters, so they
  apply across app instances. Keep the database available for these checks.
- No end-to-end verification against a live Postgres instance was performed
  in this environment (no local Postgres available) — schema was validated
  with `prisma validate`/`prisma generate`, and both apps type-check/build
  cleanly, but `prisma migrate dev` / `prisma db seed` / full runtime
  request flows have not been exercised. Run the Setup steps above to do so.
