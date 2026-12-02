# Campus Lost & Found

A student-run lost-and-found registry for a college campus. Reports are moderated, ownership claims are verified, and personal contact details are never public.

Built with Next.js 15 (App Router), React 19, TypeScript, **Supabase PostgreSQL**, and **Supabase Storage** — ready for serverless deployment on **Vercel**.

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
- Photos are validated by magic bytes, size-capped (4 MB), renamed randomly, stored in a private Supabase Storage bucket, and served through `/api/uploads/[name]` with strict sandbox headers.
- Row Level Security (RLS) denies all direct anonymous/authenticated PostgREST & Storage bucket access so sensitive tables and files can only be accessed through authenticated server logic.

---

## Requirements

- **Node.js 20 or newer** (compatible with Vercel Node 20/22/24).
- npm.
- A **Supabase** project (free tier works).

---

## Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase dashboard and run [`supabase/migrations/001_initial_schema.sql`](./supabase/migrations/001_initial_schema.sql).
   This creates:
   - Tables (`users`, `sessions`, `items`, `claims`, `flags`, `audit_log`) with foreign keys and indexes
   - Read views (`items_with_reporter`, `claims_with_people`, `flags_with_people`, `audit_log_with_actor`)
   - Transactional & aggregate RPCs (`approve_claim_tx`, `get_platform_stats`, `get_tab_counts`, `get_admin_users`)
   - Row Level Security (RLS) policies locking down direct client access
   - Private Storage bucket `item-photos` with restrictive upload/read/delete policies
3. Copy your project credentials from **Project Settings → API**:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / public key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role key** → `SUPABASE_SERVICE_ROLE_KEY` (**server-only — never expose to the browser**)

---

## Local setup

```bash
git clone https://github.com/rishabhgpt337-png/lostnfound.git
cd lostnfound
npm install
```

Copy `.env.example` to `.env.local` and fill in your Supabase keys:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
SUPABASE_STORAGE_BUCKET=item-photos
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
SEED_DEMO_DATA=true
```

Seed the database (creates the administrator and optional demo dataset):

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

`npm run seed` is safe to re-run: it adds the admin only if missing, and seeds demo items only when the `items` table is empty.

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
| `NEXT_PUBLIC_SUPABASE_URL` | *(required)* | Supabase Project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | *(required)* | Supabase public anon key. |
| `SUPABASE_SERVICE_ROLE_KEY` | *(required, server-only)* | Supabase service role key used exclusively on the server. |
| `SUPABASE_STORAGE_BUCKET` | `item-photos` | Private Supabase Storage bucket for item photos. |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Canonical site URL used in metadata and links. |
| `ALLOWED_EMAIL_DOMAINS` | *(empty)* | Comma-separated allow-list for registration. Empty accepts any domain. |
| `REQUIRE_REPORT_APPROVAL` | `true` | New reports wait for a moderator. Set `false` only if you want an unmoderated board. |
| `STALE_AFTER_DAYS` | `45` | Age after which an open report is labelled stale. |
| `SEED_ADMIN_NAME` / `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | see above | Bootstrap admin created by `npm run seed`. |
| `SEED_DEMO_DATA` | `true` | Set to `false` for production: seeds only the administrator, no demo students or items. |

---

## Security model

- **Authentication** — custom session auth: `scrypt` password hashing with per-password salts, random 256-bit session tokens stored only as SHA-256 hashes in Supabase PostgreSQL, `httpOnly` `SameSite=Lax` cookies with a 7-day expiry, and a `Secure` flag derived from the forwarded protocol.
- **Authorisation** — every server action and page re-checks the session against PostgreSQL. Admin actions call `requireAdmin()`; owner-only actions verify the reporter or claimant server-side. The middleware only short-circuits unauthenticated page requests; it is not the security boundary.
- **Database isolation (RLS)** — Row Level Security is enabled on all tables and direct `anon`/`authenticated` PostgREST & Storage access is denied, preventing client-side queries against sensitive columns (`password_hash`, `secret_detail`, `proof`, `phone`, `email`).
- **Input handling** — all writes are validated and length-limited on the server. Uploads are sniffed by magic bytes (JPG/PNG/WebP/GIF), capped at 4 MB, stored under random hex names in a private Supabase Storage bucket, and delivered with `Content-Security-Policy: default-src 'none'; sandbox`.
- **Privacy** — public pages show the reporter's first name and surname initial only. Email, phone, private detail, and claim proofs are visible to the owner, the reviewer, and admins.
- **Abuse controls** — per-instance rate limiting, DB-backed login lockout, honeypot fields, duplicate warnings, and a flagging flow for students.
- **Headers** — CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, Referrer-Policy, Permissions-Policy, HSTS, and no `X-Powered-By`.
- **Audit log** — sign-ins, reports, claims, moderation actions, and account changes are recorded with actor, target, and timestamp. Entries are append-only.

---

## Deploying to Vercel

1. Apply [`supabase/migrations/001_initial_schema.sql`](./supabase/migrations/001_initial_schema.sql) to your Supabase project.
2. Push this repository to GitHub and import it in [Vercel](https://vercel.com).
3. Add the environment variables in Vercel (**Project Settings → Environment Variables**):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (keep secret — never expose client-side)
   - `SUPABASE_STORAGE_BUCKET=item-photos`
   - `NEXT_PUBLIC_SITE_URL=https://your-app.vercel.app`
   - `ALLOWED_EMAIL_DOMAINS=yourcollege.edu` (optional)
   - `REQUIRE_REPORT_APPROVAL=true`
4. Deploy! After deployment (or locally against the production Supabase env), run `SEED_DEMO_DATA=false SEED_ADMIN_PASSWORD=<strong-password> npm run seed` once to create the initial admin account.

---

## Project layout

```
supabase/
  migrations/                PostgreSQL schema, views, RPCs, RLS, Storage bucket
src/
  app/
    page.tsx                 home
    items/                   browse + detail
    report/[type]/           lost / found submission
    login/ register/         auth pages
    dashboard/               student reports, claims, account
    admin/                   moderation, claims, flags, users, audit
    actions/                 server actions (auth, items, claims, admin)
    api/uploads/[name]/      safe image delivery from Supabase Storage
    api/health/              Supabase database health check
  components/                UI, forms, nav, cards
  lib/                       db (Supabase), auth, validation, queries, storage
scripts/
  seed.ts                    bootstrap admin + demo data
  e2e.mjs                    browser end-to-end checks
```

---

## Checks

```bash
npm run typecheck   # TypeScript
npm run build       # production build
npm run e2e         # Playwright-driven browser tests (needs the server running)
```
