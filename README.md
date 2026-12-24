# LipaRouter OS

One unified ISP hotspot billing and router operating system.

- **Online modules** (dashboard, billing engine, M-Pesa integration, APIs, remote management) are hosted on **Vercel** with a single managed **PostgreSQL** database.
- **Local router modules** (portable agent, hardware detection, offline voucher cache, captive portal) run on top of **OpenWrt**.

## Repository Layout

- `openNDS/` — Cloned upstream captive portal engine (GPL-2.0-or-later, preserved untouched).
- `RoseNet-Captive-Portal/` — Cloned upstream `ucode` voucher reference (GPL-3.0, preserved untouched).
- `docs/ARCHITECTURE.md` — Unified LipaRouter OS architecture, universal OpenWrt compatibility, offline sync, and hosting notes.
- `cloud/` — Online modules of LipaRouter OS (Next.js App Router admin interface, APIs, PostgreSQL schema `cloud/db/schema.sql`, migrations, and tests).
- `router/` — Local OpenWrt modules of LipaRouter OS (`router/agent/`, `router/portal/index.html`, and `router/build/`).

## Deploying the Cloud App to Vercel

1. Push this repository to GitHub (never commit `.env` or secrets).
2. Provision an external managed PostgreSQL database (e.g., Neon or Supabase).
3. In Vercel, import the GitHub repo and set **Root Directory** to `cloud`.
4. Add environment variables from `cloud/.env.example`:
   - `DATABASE_URL`
   - `SESSION_SECRET`
   - `MPESA_ENV`, `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`, `MPESA_PASSKEY`, `MPESA_CALLBACK_URL`
5. Run database migrations against your PostgreSQL instance:
   ```bash
   cd cloud
   npm install
   DATABASE_URL="postgresql://..." npm run db:migrate
   ```
6. Deploy on Vercel. Note that **Vercel Hobby** is strictly for personal, non-commercial use; commercial ISP deployments require **Vercel Pro**.

## Running Automated Tests

```bash
node --test cloud/tests/security.test.mjs
```
