# Production verification

## Current deployment

Commit `8f05cf031d16ce5aeceb536950d92f22181a4630` is pushed to `main` and was deployed to Vercel Production. Additive database migrations 005–007 were applied to the confirmed production Neon default branch after a snapshot; existing router and credential records were preserved.

The current local dependency and CI changes have not yet been pushed and therefore are not represented by the live deployment.

## Live checks

| URL | Result |
|---|---|
| `https://liparouteros.ispflow.co.ke/api/health` | HTTP 200, JSON |
| `https://liparouteros.ispflow.co.ke/api/routers` | HTTP 401 unauthenticated, JSON |
| `https://liparouteros.ispflow.co.ke/downloads/installer` | HTTP 503, JSON; download intentionally disabled |

Previous route checks found `/`, `/downloads`, `/login`, and `/register` reachable. Reachability does not verify account creation or login; neither was submitted. A validly formatted, nonexistent pairing code reached the pairing verification handler and returned 404; this does not prove successful pairing or tenant isolation.

The GitHub run for deployed commit `8f05cf0` failed its cloud-test job because cloud dependencies were not installed. The local workflow adds `npm ci` for the cloud job, and the exact cloud suite passes locally (16/16). A fresh push-triggered GitHub run remains required.

## Installer and download gate

The latest local package is v2.0.0, 126,333,286 bytes, SHA-256 `bb30dc8e82e84a12e848477006b3305f7ab2c5b20051bcc676366e6fb3958d2d`, unsigned. Its packaged-resource smoke check passed; it has not been clean-installed or launched. It shares the version of an existing immutable release and must not be published over that release.

The production installer endpoint remains disabled (HTTP 503). No production installer download, checksum comparison, or approved firmware download was performed.

## Production readiness

Registration/login, tenant-isolation integration, live router pairing/telemetry, real payment activation, Hotspot/PPPoE/FreeRADIUS, clean Windows installation/launch/uninstall, and physical router/firmware tests remain unverified or incomplete. Production readiness is **not established**.
