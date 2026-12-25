# Software blocker register

| Priority | Blocker | Evidence / release impact |
|---|---|---|
| P1 | Controlled installer installation and pairing workflow remain unverified | The registered installed copy launched and rendered its v2.0.0 interface. The setup UI advanced amid detected user input, so the exact installed artifact/provenance is unconfirmed; clean install/uninstall and packaged pairing-flow tests remain outstanding. |
| P0 | No verified firmware/profile pipeline | Catalogue profiles remain investigatory; no artifact/signature/approval or firmware install/recovery test. |
| P0 | Windows installer lacks release-ready installation and recovery | A pairing wizard and agent provisioning flow now exist and pass simulated SSH tests. Firmware download/signature validation, safe firmware installation, reboot verification, clean install/uninstall, and physical first-heartbeat tests remain incomplete. |
| P0 | Current installer package has not been installed or launched | Current-source NSIS build and packaged-resource smoke pass; HTTPS verification is only mock-tested. No clean installation, current GUI launch, pairing, upgrade, or uninstall test. |
| P0 | Router service integration is incomplete | No tested captive portal, PPPoE, FreeRADIUS, accounting, expiry/FUP enforcement, remote command/ack protocol, or offline policy. |
| P0 | No end-to-end tenant/security integration tests | Existing tests are unit tests; no two-tenant, pairing, revocation, router sync, or payment integration suite was run. |
| P1 | Migrations are not deployed | Migrations 005-007 passed a temporary-branch schema check, including an idempotency rerun of 007, and were discarded. Production/default branch is unchanged; current APIs depend on those migrations. |
| P1 | Production proxy client-IP semantics are unverified | Rate limiting uses the last `X-Forwarded-For` entry. It passed unit tests but production Vercel proxy behavior has not been confirmed; do not rely on this limit as a production security boundary until verified. |
| P1 | Dashboard operations incomplete | No subscription billing/plan changes, router rotation/revocation UI, complete session/traffic/log/firmware views, voucher sale/export controls, or payment activation E2E. |
| P1 | Registration/login not submitted against a safe test environment | Live pages return 200, but no test account was available; no production account was created. |
| P1 | Build changes not pushed/deployed | Verified source changes are committed on local `main`; no CI run or Vercel deployment exists for this change. |
| P2 | Unauthenticated installer route spelling | `/api/installer/download` returns 401 because it is not the public route. The actual public route is `/downloads/installer` and safely returns 503. |

These are software blockers in addition to physical hardware validation; the final acceptance condition is not met.
