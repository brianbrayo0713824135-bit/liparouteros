# LipaRouter OS — Unified System Architecture

LipaRouter OS is **one product and one unified operating system**. Its online modules (dashboard, billing engine, M-Pesa integration, APIs, remote management) are hosted on **Vercel** using a single **PostgreSQL** database, while its local router modules (hardware detection, offline voucher cache, captive portal, synchronization) run on **OpenWrt**.

## 1. Repository Audit & Reuse Strategy

LipaRouter OS builds upon two cloned reference repositories preserved untouched in the workspace:

| Repository | License | Reusable Components | How LipaRouter OS Uses It |
| --- | --- | --- | --- |
| `openNDS/` (v11.2.0) | GPL-2.0-or-later | `opennds`, `ndsctl`, `libopennds.sh`, `binauth_log.sh`, ThemeSpec Mode 3 (`login_option_enabled=3`), per-client rate & quota enforcement | Captive portal engine on OpenWrt routers |
| `RoseNet-Captive-Portal/` | GPL-3.0 | `ucode` atomic JSON store pattern (`store.uc`), `voucher.uc` CLI pattern, `theme_rosenet.sh` zero-JS GET form flow, `custombinauth.sh` hook | Adapted into `router/agent/` for LipaRouter OS offline voucher cache, speed enforcement, and cloud sync |

Both original repositories and their copyright notices remain intact in `openNDS/` and `RoseNet-Captive-Portal/`.

## 2. Cloud Hosting Architecture (Vercel + Managed PostgreSQL)

```text
[Admin Browser] ──HTTPS──> [Vercel: Next.js App Router + Serverless API] ──TLS──> [Managed PostgreSQL]
                                    ▲
                                    │ Outbound HTTPS (Bearer / HMAC router auth)
                                    │
[Wi-Fi Client] ──HTTP:2050──> [OpenWrt Router: openNDS + LipaRouter ucode Agent]
```

- **Source Control:** GitHub
- **Web App & API:** Vercel (Next.js App Router + serverless route handlers)
- **Database:** External managed PostgreSQL (e.g., Neon, Supabase, or RDS) connected via `DATABASE_URL`
- **No VPS / Docker required** for the cloud platform.
- **Commercial Hosting Note:** Vercel Hobby is strictly for personal, non-commercial use. Commercial ISP deployments require **Vercel Pro** (or Enterprise), which also enables more frequent cron schedules and higher serverless execution limits.

## 3. Component Separation

1. **`cloud/`** — Next.js SaaS management dashboard, REST/JSON APIs, M-Pesa Daraja integration, PostgreSQL migrations, and automated tests.
2. **`cloud/db/schema.sql`** — Normalized PostgreSQL schema with tenant isolation (`organization_id`), indexes, foreign keys, and unique constraints.
3. **`router/agent/`** — Lightweight OpenWrt `ucode` agent (`liparouter.uc`, `sync.sh`), OpenNDS ThemeSpec (`theme_liparouter.sh`), and BinAuth hook.
4. **`router/portal/`** — Minimal HTML/CSS captive portal splash page (zero external JS/CDN dependencies, works offline).
5. **`router/build/`** — OpenWrt ImageBuilder configuration notes and flash-budget verification for TP-Link TL-MR3420 V5.

## 4. Universal OpenWrt Compatibility & Resource Profiles

LipaRouter OS is **not** locked to any single router model. The portable agent (`router/agent/`) uses `detect.sh` to inspect hardware, OpenWrt version, kernel, firewall (`fw4`/`fw3`), and network/wireless interfaces dynamically via `ubus`, `uci`, `/proc`, and `/etc/os-release`.

Three deployment profiles are selected automatically based on detected resources:

- **LITE** (`>= 32 MB RAM`, `>= 1 MB free flash`): Minimal agent, local voucher validation, basic captive portal, outbound cloud sync. Suitable for constrained devices such as TP-Link TL-MR3420 V5 (64 MB / 8 MB, via ImageBuilder).
- **STANDARD** (`>= 128 MB RAM`, `>= 8 MB free flash`): Full openNDS integration, extended session tracking, larger voucher cache.
- **ADVANCED** (`>= 256 MB RAM`, `>= 32 MB free flash`): Multi-WAN ready, advanced monitoring, optional local services.

No target in `router/build/compatibility-matrix.json` is marked verified until tested on physical hardware. Do **not** replace existing ISP/network configurations without explicit approval; `install.sh` creates a timestamped UCI backup first.

## 5. Offline Router Operation & Conflict Resolution

When WAN/internet is unavailable:
- **Captive portal login:** Served locally by OpenNDS (`:2050`) via `theme_liparouter.sh` and `router/portal/index.html`.
- **Cached voucher & customer auth:** Validated locally against `/etc/liparouter/cache.json` (synchronized periodically while online).
- **Speed & quota enforcement:** Passed directly to OpenNDS (`upload_rate`, `download_rate`, `upload_quota`, `download_quota`, `sessiontimeout`).
- **Timekeeping:** Uses router monotonic uptime for active session elapsed time and UTC epoch (last NTP/cloud sync) for expiry checks.
- **Event queue & duplicate protection:** Local redemptions and session events are appended to `/tmp/liparouter/queue.jsonl` with a deterministic `event_id` (UUID/hash). When connectivity returns, `sync.sh` POSTs the batch to `/api/router/sync`; PostgreSQL enforces uniqueness on `event_id` and voucher status (`unused` → `active`) so retries never double-activate or double-charge.
- **M-Pesa transactions:** Require live internet connectivity. When offline, the portal clearly disables M-Pesa checkout and offers voucher/account login.
