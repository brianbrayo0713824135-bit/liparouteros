# LipaRouter OS implementation status

This is an evidence-based snapshot of the current working tree, based on commit `189365d9f4da551a74516eee175a50cb5a0df172`. Current worktree changes have not been pushed or deployed.

| Area | Status | Evidence / limitation |
|---|---|---|
| Public website routes | Implemented, route-checked | Production returned HTTP 200 for `/`, `/downloads`, `/login`, and `/register`. This does not verify form submissions. |
| Registration, login, organisation creation | Partially implemented; unverified end to end | Cloud routes and pages build. No safe test account was used and no production registration/login was submitted. |
| Tenant-scoped customer/package/voucher APIs | Partially implemented | Authenticated handlers scope records to the session organisation; selected package joins were tightened. No two-tenant API integration suite was run. |
| Dashboard navigation and data pages | Partially implemented | Sidebar destinations exist; metrics/detail views build. Subscription changes, router commands, full logs/session history and several requested operations are absent. |
| Router pairing | Partially implemented | Cloud creates hashed, expiring one-use codes and binds a permanent device UUID to the code's organisation. Dashboard-to-agent pairing was not exercised; QR and installer pairing are absent. |
| Router identity and credentials | Partially implemented | Schema and APIs store device identity and hashed router-specific credentials. No physical device/certificate provisioning was tested. |
| Router polling and telemetry | Partially implemented | HTTPS sync handler, telemetry fields, queued event handling and a boot service exist. No live router or protocol integration test was run; command delivery/acknowledgement is absent. |
| Offline voucher synchronization | Partially implemented | Agent persists a local queue and retries with capped backoff; cloud only returns sold vouchers. No race, disconnect/reconnect, or hardware test was run. |
| M-Pesa STK and callback verification | Partially implemented | Tenant-scoped configuration and provider STK-query verification are implemented; unit tests pass. No Safaricom sandbox/production transaction was run. |
| Subscription billing | Missing for operations | Read-only plan/subscription/payment records exist. No plan change, renewal collection, or subscription payment flow exists. |
| Hotspot, PPPoE, FreeRADIUS, shaping/accounting | Missing / unverified | A voucher portal page and agent primitives exist; they are not an integrated, tested captive-portal/PPPoE/RADIUS service. |
| Firmware catalogue and release pipeline | Missing for production release | Catalogue profiles are marked `investigate`; no verified images, signing pipeline, approval workflow, or published firmware were found. |
| Windows installer | Partially implemented; launch failed | Windows x64 NSIS build, renderer/typecheck/tests and package-resource checks pass. Two launch attempts produced no visible window and the process was not running afterward. No clean install/uninstall test. |
| Download centre | Safely disabled | Production `/downloads/installer` returns HTTP 503 JSON until an approved build exists. Existing GitHub v2.0.0 asset is not approved for this source. |
| Production deployment of this working tree | Not done | No commit, push, migration application, or Vercel deployment was triggered. |

## Verification run

- Cloud: 14 tests passed; latest `next build` completed successfully.
- Installer: 4 tests passed; TypeScript check, Vite renderer build, Windows x64 NSIS packaging, and packaged-resource smoke check passed.
- Router scripts: `sh -n` passed for the shell scripts and init service; both device catalogue JSON files parsed.
- Migrations 005 and 006: applied on an isolated Neon temporary branch, schema/indexes inspected, then the branch was discarded. The parent/default branch was not changed.
- Production health: HTTP 200, database reported connected.
- Physical router, clean Windows installation, real payment, and full end-to-end workflows: not tested.
