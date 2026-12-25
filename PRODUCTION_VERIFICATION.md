# Production verification

## Live checks

| URL | Result |
|---|---|
| `https://liparouteros.ispflow.co.ke/` | HTTP 200 |
| `/downloads` | HTTP 200; visible copy says there is no approved Windows build and downloads are disabled |
| `/login` | HTTP 200; page route only, no login submission |
| `/register` | HTTP 200; page route only, no account creation |
| `/api/health` | HTTP 200; JSON reported `status: ok`, `database: connected` |
| `/downloads/installer` | HTTP 503, `application/json`; explicit “unavailable until a complete, hardware-verified Windows build is published” response |
| `/api/installer/download` | HTTP 401; this is not the route implemented by the site and must not be used |

The public download page was visually inspected in Chrome. The existing GitHub v2.0.0 release asset was downloaded: 174,717,161 bytes, SHA-256 `eb5fb38120826757d211559bbba3f187c2770927bcf331e17c99de055ff48fd4`, `MZ` executable header, Authenticode `NotSigned`. It is not approved for the current source.

The production login page was also inspected without submitting credentials. Production schema inspection found the `db/schema.sql` baseline and schema additions through migration 004, but not migration 005's `payments.mpesa_configuration_id`, migration 006's router identity columns, or `router_pairing_codes`. No production database mutation was made.

The current-source local Windows test package is version 2.0.0, 86,909,064 bytes, SHA-256 `b6418e5ae23d8204eade2dfa06287934871863721ce30f938fbc956cf91ebaa9`, and unsigned. It passes a packaged-resource smoke check but has not been installed or launched. It is not published; the live download gate remains disabled.

## Deployment state

No source changes from this turn were pushed, no production migration was applied, and no Vercel deployment was triggered. Therefore the live site is not evidence for the local changes. Do not claim a current deployment or API integration based on the local build.
