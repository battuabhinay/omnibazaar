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
                       (30 Tables + swiftbazaar_state)
```

---

## 2. Supabase Database Setup

1. Create a project at [Supabase](https://supabase.com).
2. Open the **SQL Editor** in your Supabase dashboard.
3. Paste the contents of `supabase-schema.sql` and click **Run**.
4. In Supabase **Project Settings -> API**, copy:
   - **Project URL** (`SUPABASE_URL`)
   - **service_role secret** (`SUPABASE_SERVICE_ROLE_KEY`)

---

## 3. Cloudflare Pages & GitHub Deployment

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
   - `SUPABASE_ANON_KEY` = your Supabase `anon` / publishable key (recommended for Auth sign-in)
   - `SUPABASE_SERVICE_ROLE_KEY` = your Supabase `service_role` / secret key
   - `OWNER_ADMIN_EMAIL` = your authorized Owner email address (for `/owner-panel`)
   - `SESSION_SECRET` = a long random string used to sign HttpOnly login cookies
   - Optional: `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`
4. In **Supabase Dashboard -> Authentication -> Users**, add the owner user with that exact `OWNER_ADMIN_EMAIL`, a strong password, and **Auto Confirm User** checked. (In **Authentication -> Providers -> Email**, keep **Confirm email** off if you want customers to sign in immediately after signup, or leave it on so they confirm by email link first.)
5. Deploy on Cloudflare Pages, then open `https://<your-domain>/owner-panel` and sign in with that Supabase email & password. You can verify configuration flags anytime at `https://<your-domain>/api/health`.
