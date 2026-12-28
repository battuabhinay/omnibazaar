# Omnibazaar Hyperlocal Quick-Commerce Marketplace
## Architecture, Supabase Setup & Cloudflare Pages Deployment Guide

Omnibazaar is a hyperlocal quick-commerce marketplace with Customer, Supplier, Delivery Partner, and private Owner Control (`/owner-panel`) portals backed by **Supabase** and ready for **Cloudflare Pages** (as well as Node/Vercel). **No Gemini API key is required.**

---

## 1. System Architecture Overview

```
[Customers / Suppliers / Riders / Owner HQ]
                    |
        [Cloudflare Pages CDN + SPA]
                    |
   [Cloudflare Pages Functions (/functions/api/[[path]].ts)]
                    |
        +-----------+-----------+
        |                       |
 [Razorpay Gateway]    [Supabase REST + PostgreSQL]
                       (swiftbazaar_state + Supabase Auth)
```

The app currently persists marketplace data as one JSON document in
`public.swiftbazaar_state` and uses Supabase Auth for owner sign-in. The other
relational tables in `supabase-schema.sql` are schema scaffolding; the app does
not currently read or write marketplace data through those tables.

---

## 2. Supabase Database Setup

1. Create a project at [Supabase](https://supabase.com).
2. Open the **SQL Editor** in your Supabase dashboard.
3. Paste the contents of `supabase-schema.sql` and click **Run**.
   For an existing project, inspect its tables and policies before rerunning the
   full script; not every policy statement is idempotent. The app's
   `swiftbazaar_state` table is backend-only, with RLS enabled and access limited
   to `service_role`.
4. In **Project Settings -> API**, copy the **Project URL** and API keys:
   - Project URL -> `SUPABASE_URL`
   - Publishable key -> `SUPABASE_PUBLISHABLE_KEY` (used for Supabase Auth)
   - Secret key -> `SUPABASE_SECRET_KEY` (server-side database access)
5. Keep the secret key private. Never add it to a `VITE_*` or
   `NEXT_PUBLIC_*` variable or expose it in browser code.
6. For phone OTP sign-in, enable the Phone provider and configure a supported
   SMS provider under **Authentication -> Providers -> Phone**. The app sends
   real Supabase OTPs; it does not provide test codes.

---

## 3. Local Configuration

1. Copy `.env.example` to `.env` and fill in `SUPABASE_URL`,
   `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY`.
2. Set `SESSION_SECRET` to a long random value. For owner sign-in, also set
   `OWNER_ADMIN_EMAIL` to the exact email address of the owner account.
3. Run `npm run dev` and open `http://localhost:3000/api/health`. Confirm
   `database` is `supabase`, `supabaseAuthConfigured` and
   `sessionSecretConfigured` are `true`. If using owner sign-in,
   `ownerEmailConfigured` must also be `true`.
4. To verify database access, open **Table Editor -> swiftbazaar_state** in
   Supabase and confirm the app created the `primary` row.
5. In **Supabase -> Authentication -> Users**, create/confirm the owner account
   with the same email address. The owner signs in at `/owner-panel`.

---

## 4. Cloudflare Pages & GitHub Deployment

### Push to GitHub:
```bash
git init
git add .
git commit -m "feat: Omnibazaar for Cloudflare Pages and Supabase"
git branch -M main
git remote add origin https://github.com/[your-username]/omnibazaar.git
git push -u origin main
```

### Deploy on Cloudflare Pages:
1. Open **Cloudflare Dashboard -> Workers & Pages -> Create -> Pages -> Connect to Git** and select your repository.
2. Configure the build:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. In **Settings -> Environment variables (Production & Preview)**, add:
   - `SUPABASE_URL` = your Supabase Project URL (`https://....supabase.co`)
   - `SUPABASE_PUBLISHABLE_KEY` = your Supabase publishable key
   - `SUPABASE_SECRET_KEY` = your Supabase secret key; configure
     it as a secret and never use a `NEXT_PUBLIC_` or `VITE_` prefix
   - `OWNER_ADMIN_EMAIL` = your authorized Owner email address (for `/owner-panel`)
   - `SESSION_SECRET` = a long random secret used to sign HttpOnly login cookies;
     it must be identical across all production instances and must not be omitted
   - Optional: `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`
4. In **Supabase Dashboard -> Authentication -> Users**, add the owner user with that exact `OWNER_ADMIN_EMAIL`, a strong password, and **Auto Confirm User** checked. (In **Authentication -> Providers -> Email**, keep **Confirm email** off if you want customers to sign in immediately after signup, or leave it on so they confirm by email link first.)
5. Deploy on Cloudflare Pages, then open `https://<your-domain>/api/health`
   and confirm the configuration flags. Verify database access by checking
   that `swiftbazaar_state` contains the `primary` row in Supabase. Then open
   `https://<your-domain>/owner-panel` and sign in with the Supabase email and
   password.
---

## 5. One-command Cloudflare Workers deploy (current setup)

This repository also ships a Cloudflare Worker (`worker/index.ts`) that serves the
built SPA from `dist/` and routes `/api/*` through the same handler as Cloudflare
Pages Functions. The Worker is deployed at:

**https://omnibazaar.battuabhi7.workers.dev**

### First-time setup

```bash
npx wrangler login          # once per machine
npm run deploy              # builds the SPA, then runs `wrangler deploy`
```

`wrangler.toml` holds the public configuration (`SUPABASE_URL`,
`SUPABASE_PUBLISHABLE_KEY`, `OWNER_ADMIN_EMAIL`). The two sensitive values are
stored as Worker secrets and never committed:

```bash
npx wrangler secret put SUPABASE_SECRET_KEY
npx wrangler secret put SESSION_SECRET
```

(`wrangler secret bulk <file.json>` also sets both at once.)

### Real-time updates on Cloudflare

The Worker cannot hold a long-lived WebSocket, so the app publishes events
through **Supabase Realtime broadcast** (`/realtime/v1/api/broadcast`) and
browsers subscribe over WSS to the public `omnibazaar` channel. The browser
fetches `/api/realtime/config` to learn which transport to use:

1. `supabase` — Supabase Realtime broadcast channel (used on Cloudflare/Vercel)
2. `websocket` — local Node WebSocket server at `/ws` (when Supabase is not configured)
3. `polling` — last-resort fallback, 8 second interval

### Instant sign-up

`POST /api/auth/email/signup` creates accounts through Supabase's Admin Auth API
with `email_confirm: true`, so new members are signed in immediately (no
confirmation email round-trip, works with Supabase's default SMTP limits).
Sign-in remains email + password via Supabase Auth.

### Enabling "Continue with Google"

The **Continue with Google** button is always shown. It works as soon as the Google
provider is switched on in Supabase:

1. In [Google Cloud Console](https://console.cloud.google.com/) → APIs & Services →
   Credentials, create an **OAuth client ID** (Web application).
2. Add this authorized redirect URI:
   `https://<your-supabase-ref>.supabase.co/auth/v1/callback`
3. In **Supabase → Authentication → Providers → Google**, enable the provider and
   paste the Client ID and Client Secret.
4. In **Supabase → Authentication → URL Configuration**, add your site to Site URL
   and Redirect URLs, e.g. `https://omnibazaar.battuabhi7.workers.dev/**`
   (and `http://localhost:3000/**` for local dev).

Until those steps are done, clicking the button shows the exact setup instructions
instead of failing silently. Google sign-in reuses the existing session flow: the
browser returns from Supabase with the access token in the URL hash, and
`POST /api/auth/session` exchanges it for the app's HttpOnly session cookie.

### Updating after code changes

```bash
npm run deploy
```

Commit and push after deploying if you also use Cloudflare Pages Git integration.
