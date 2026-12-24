# Software blocker register

| Priority | Blocker | Evidence / release impact |
|---|---|---|
| P0 | Installer launch does not produce a visible window | Two approved local launches failed to expose a window; app was not running afterward. Do not publish the local EXE. |
| P0 | No verified firmware/profile pipeline | Catalogue profiles remain investigatory; no artifact/signature/approval or firmware install/recovery test. |
| P0 | Windows installer has no complete install, pairing, post-reboot verification flow | Installation is disabled; pairing, firmware download/signature verification, reboot and first-heartbeat flow are missing. |
| P0 | Router service integration is incomplete | No tested captive portal, PPPoE, FreeRADIUS, accounting, expiry/FUP enforcement, remote command/ack protocol, or offline policy. |
| P0 | No end-to-end tenant/security integration tests | Existing tests are unit tests; no two-tenant, pairing, revocation, router sync, or payment integration suite was run. |
| P1 | Migrations are not deployed | Migrations 005/006 passed a temporary-branch schema check and were discarded; production/default branch is unchanged. Current uncommitted APIs depend on those migrations. |
| P1 | Dashboard operations incomplete | No subscription billing/plan changes, router rotation/revocation UI, complete session/traffic/log/firmware views, voucher sale/export controls, or payment activation E2E. |
| P1 | Registration/login not submitted against a safe test environment | Live pages return 200, but no test account was available; no production account was created. |
| P1 | Build changes not pushed/deployed | Worktree remains uncommitted on `main`; no CI run or Vercel deployment exists for this diff. |
| P2 | Unauthenticated installer route spelling | `/api/installer/download` returns 401 because it is not the public route. The actual public route is `/downloads/installer` and safely returns 503. |

These are software blockers in addition to physical hardware validation; the final acceptance condition is not met.
