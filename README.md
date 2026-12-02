# Campus Lost & Found

A student-run lost-and-found registry for a college campus. Reports are moderated, ownership claims are verified, and personal contact details are never public.

Built with Next.js 15 (App Router), React 19, TypeScript, and SQLite through Node's built-in `node:sqlite` — no external database, no paid services, nothing to configure beyond a `.env.local`.

---

## What it does

**Students**

- Register and sign in with a college email address.
- Report a lost item or a found item, with an optional photo and one private identifying detail.
- Browse and search the registry, filtering by type, category, location, keyword, and date range.
- Claim a found item with proof of ownership; track the outcome from a dashboard.
- Mark their own reports recovered, edit contact details, and change their password.

**Moderators (admin role)**

- Review every new report and approve, reject (with a reason), archive, or delete it.
- Review ownership claims and approve or decline them with a note.
- Resolve student flags on listings.
- Search accounts, suspend or reinstate users, and grant or revoke admin access.
- Read an append-only audit log of every decision.

**Built-in safeguards**

- Report approval queue (`REQUIRE_REPORT_APPROVAL=true`) so nothing goes live unchecked.
- Duplicate detection warns before a near-identical report is posted.
- Rate limiting and honeypot fields on auth and report forms.
- 5 failed sign-ins lock the account for 15 minutes.
- Contact details are exchanged only after a claim is approved.
- Photos are validated by magic bytes, size-capped, renamed randomly, and served through a safe route.

---

## Requirements

- **Node.js 24 or newer** (uses the built-in `node:sqlite` module; tested on Node 24.22).
- npm.

---

## Local setup

```bash
git clone https://github.com/rishabhgpt337-png/lostnfound.git
cd lostnfound
npm install
```

Create `.env.local`:

```dotenv
DATABASE_PATH=./data/app.db
UPLOAD_DIR=./data/uploads
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# Leave blank to accept any email domain. Set to restrict registration,
# e.g. ALLOWED_EMAIL_DOMAINS=college.edu,students.college.edu
ALLOWED_EMAIL_DOMAINS=

# New reports start as "pending" until a moderator approves them.
REQUIRE_REPORT_APPROVAL=true

# Reports older than this are marked stale in the dashboard.
STALE_AFTER_DAYS=45

# Bootstrap administrator created by the seed script.
SEED_ADMIN_NAME=Registry Administrator
SEED_ADMIN_EMAIL=admin@campus.edu
SEED_ADMIN_PASSWORD=Registry@2026
```

Seed the database (creates tables, the administrator, and a small demo dataset):

```bash
npm run seed
```

Run it:

```bash
npm run dev      # development, http://localhost:3000
npm run build    # production build
npm start        # production server
```

### Demo data

`npm run seed` is safe to re-run: it adds the admin only if missing, and seeds demo items only when the items table is empty.

| Account | Password | Role |
| --- | --- | --- |
| `admin@campus.edu` | `Registry@2026` | Administrator |
| `ananya@college.edu` | `Student@2026` | Student |
| `rahul@college.edu` | `Student@2026` | Student |
| `priya@college.edu` | `Student@2026` | Student |
| `aman@college.edu` | `Student@2026` | Student |
| `sara@college.edu` | `Student@2026` | Student |

The seeded admin password comes from `SEED_ADMIN_PASSWORD`. **Change it before any real deployment** (Account → Password) and never commit `.env.local`.

To start over:

```bash
# PowerShell
$env:ALLOW_DB_RESET="true"; npm run seed -- --reset
```

This deletes all rows (including real users) — it is guarded so it cannot run by accident.

---

## Configuration reference

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_PATH` | `./data/app.db` | SQLite file. WAL mode is enabled; back up the file to back up the registry. |
| `UPLOAD_DIR` | `./data/uploads` | Where item photos are written. Mount a persistent volume here in production. |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Canonical site URL used in metadata and links. |
| `ALLOWED_EMAIL_DOMAINS` | *(empty)* | Comma-separated allow-list for registration. Empty accepts any domain. |
| `REQUIRE_REPORT_APPROVAL` | `true` | New reports wait for a moderator. Set `false` only if you want an unmoderated board. |
| `STALE_AFTER_DAYS` | `45` | Age after which an open report is labelled stale. |
| `SEED_ADMIN_NAME` / `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | see above | Bootstrap admin created by `npm run seed`. |
| `SEED_DEMO_DATA` | `true` | Set to `false` for production: seeds only the administrator, no demo students or items. |

---

## Security model

- **Authentication** — custom session auth: `scrypt` password hashing with per-password salts, random 256-bit session tokens stored only as SHA-256 hashes, `httpOnly` `SameSite=Lax` cookies with a 7-day expiry, and a `Secure` flag derived from the forwarded protocol.
- **Authorisation** — every server action and page re-checks the session against the database. Admin actions call `requireAdmin()`; owner-only actions verify the reporter or claimant server-side. The middleware only short-circuits unauthenticated page requests; it is not the security boundary.
- **Input handling** — all writes are validated and length-limited on the server. Uploads are sniffed by magic bytes (JPG/PNG/WebP/GIF), capped at 5 MB, and stored under random hex names.
- **Privacy** — public pages show the reporter's first name and surname initial only. Email, phone, private detail, and claim proofs are visible to the owner, the reviewer, and admins.
- **Abuse controls** — in-memory per-IP/user rate limiting, login lockout, honeypot fields, duplicate warnings, and a flagging flow for students.
- **Headers** — CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, Referrer-Policy, Permissions-Policy, HSTS, and no `X-Powered-By`.
- **Audit log** — sign-ins, reports, claims, moderation actions, and account changes are recorded with actor, target, and timestamp. Entries are append-only.

### Deployment

**Vercel does not work for this app.** Two hard blockers: `node:sqlite` is not available unflagged on Vercel's Node 22 runtime, and Vercel's filesystem is read-only except an ephemeral `/tmp`, so the SQLite file and uploaded photos cannot persist. You need a host with a persistent disk.

#### Render (recommended)

The repository includes `render.yaml`, which provisions a Node web service with a 1 GB disk mounted at `/var/data`.

1. Push the repo and create a new **Blueprint** in Render pointing at it.
2. When prompted, fill in:
   - `SEED_ADMIN_EMAIL` — the first administrator's email.
   - `SEED_ADMIN_PASSWORD` — a strong password (12+ characters).
   - `ALLOWED_EMAIL_DOMAINS` — your college domain, e.g. `college.edu`.
   - `NEXT_PUBLIC_SITE_URL` — the service URL Render gives you, e.g. `https://campus-lost-found.onrender.com`.
3. Deploy. The start command runs `npm run seed` (idempotent, admin only because `SEED_DEMO_DATA=false`) and then `npm start`.

Notes:

- **A persistent disk requires a paid instance** (Starter or higher, roughly $7/month). The free plan has an ephemeral filesystem — reports and photos would be lost on every deploy or restart.
- Pick the region closest to campus (the blueprint uses `singapore`; change to `oregon`, `ohio`, `virginia`, or `frankfurt` if that is closer).
- Back up `/var/data` or copy `app.db` periodically. Losing the disk loses the registry.
- If you change `SEED_ADMIN_PASSWORD` later, the seed does not overwrite the existing administrator's password. Use the dashboard password form instead.

#### Any VPS or a college server

```bash
npm ci
npm run build
DATABASE_PATH=/srv/lostfound/app.db UPLOAD_DIR=/srv/lostfound/uploads npm run seed
DATABASE_PATH=/srv/lostfound/app.db UPLOAD_DIR=/srv/lostfound/uploads npm start
```

Put it behind nginx/Caddy with TLS; the proxy must set `X-Forwarded-Proto` so session cookies are marked `Secure`. Use a process manager (systemd, pm2) to restart on boot.

#### Scaling

This build assumes a single Node process. SQLite and in-memory rate limiting do not coordinate across instances. If you need more than one, move sessions/limits to Redis and the database to Postgres.

---

## Project layout

```
src/
  app/
    page.tsx                 home
    items/                   browse + detail
    report/[type]/           lost / found submission
    login/ register/         auth pages
    dashboard/               student reports, claims, account
    admin/                   moderation, claims, flags, users, audit
    actions/                 server actions (auth, items, claims, admin)
    api/uploads/[name]/      safe image delivery
    api/health/              database health check
  components/                UI, forms, nav, cards
  lib/                       db, auth, validation, queries, storage
scripts/
  seed.ts                    bootstrap admin + demo data
  e2e.mjs                    browser end-to-end checks
data/                        SQLite database and uploads (gitignored)
```

---

## Checks

```bash
npm run typecheck   # TypeScript
npm run build       # production build
npm run e2e         # Playwright-driven browser tests (needs the server running)
```

`npm run e2e` expects a seeded database and a production server on `http://localhost:3000` (override with `E2E_BASE_URL`). It registers a student, uploads a photo, walks a report through moderation, submits and approves a claim, marks it recovered, checks duplicate warnings, exercises admin pages, verifies access control and security headers, and captures desktop/mobile screenshots in `screenshots/`.
