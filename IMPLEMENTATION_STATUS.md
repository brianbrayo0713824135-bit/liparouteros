# LipaRouter OS implementation status

This is an evidence-based snapshot of local `main`, based on `dc3c9a45e3490d6e8c79ef0a1e573bfa85c82576` plus the verified pairing follow-up. The follow-up is committed locally but has not been pushed or deployed.

| Area | Status | Evidence / limitation |
|---|---|---|
| Public website routes | Implemented, route-checked | Production returned HTTP 200 for `/`, `/downloads`, `/login`, and `/register`. The live login page was inspected without submitting credentials; registration and login are not verified. |
| Registration, login, organisation creation | Partially implemented; unverified end to end | Cloud routes and pages build. No safe test account was used and no production registration/login was submitted. |
| Tenant-scoped customer/package/voucher APIs | Partially implemented | Authenticated handlers scope records to the session organisation; selected package joins were tightened. No two-tenant API integration suite was run. |
| Dashboard navigation and data pages | Partially implemented | Sidebar destinations exist; metrics/detail views build. Subscription changes, router commands, full logs/session history and several requested operations are absent. |
| Router pairing | Partially implemented | Cloud creates hashed, expiring one-use codes and binds a permanent device UUID to the code's organisation. The renderer initializes on Pair Router and the SSH agent-deployment path exists; simulated transport tests pass. The installed GUI was observed, but its pairing view/flow, live API, tenant isolation, and physical-router pairing were not tested. |
| Router identity and credentials | Partially implemented | Schema and APIs store device identity and hashed router-specific credentials. No physical device/certificate provisioning was tested. |
| Router polling and telemetry | Partially implemented | HTTPS sync handler, telemetry fields, queued event handling and a boot service exist. No live router or protocol integration test was run; command delivery/acknowledgement is absent. |
| Offline voucher synchronization | Partially implemented | Agent persists a local queue and retries with capped backoff; cloud only returns sold vouchers. No race, disconnect/reconnect, or hardware test was run. |
| M-Pesa STK and callback verification | Partially implemented | Tenant-scoped configuration and provider STK-query verification are implemented; unit tests pass. No Safaricom sandbox/production transaction was run. |
| Subscription billing | Missing for operations | Read-only plan/subscription/payment records exist. No plan change, renewal collection, or subscription payment flow exists. |
| Hotspot, PPPoE, FreeRADIUS, shaping/accounting | Missing / unverified | A voucher portal page and agent primitives exist; they are not an integrated, tested captive-portal/PPPoE/RADIUS service. |
| Firmware catalogue and release pipeline | Missing for production release | Catalogue profiles are marked `investigate`; no verified images, signing pipeline, approval workflow, or published firmware were found. |
| Windows installer | Partially implemented; installed UI launch observed | Windows x64 NSIS build, renderer/typecheck, 11 tests, and package-resource checks pass. The setup UI and a registered Windows installation were observed; launching the installed copy rendered the v2.0.0 interface. Setup advanced amid detected user input, so installation provenance and a controlled clean-install test are unverified. No pairing action, upgrade, restart persistence, or uninstall test. |
| Download centre | Safely disabled | Production `/downloads/installer` returns HTTP 503 JSON until an approved build exists. Existing GitHub v2.0.0 asset is not approved for this source. |
| Production deployment of this working tree | Blocked / not done | Production Neon has the baseline and migration additions through 004 but lacks additions from 005/006. No production migration, push, or Vercel deployment was triggered. |

## Verification run

- Cloud: 14 tests passed; latest `next build` completed successfully.
- Installer: 11 tests passed; TypeScript check, Vite renderer build, Windows x64 NSIS packaging, Electron syntax checks, and packaged-resource smoke check passed. Pairing tests use a simulated SSH transport.
- Router scripts: `sh -n` passed for the shell scripts and init service; both device catalogue JSON files parsed.
- Migration runner uses `db/schema.sql` as its baseline (there is no `001_initial_schema.sql` file) and then migrations 002–006. Production schema inspection found baseline and 002–004 additions but not migrations 005/006. Those migrations were previously tested on an isolated Neon branch; the production branch was not changed.
- Current local Windows installer artifact: version 2.0.0, 86,907,719 bytes, SHA-256 `a740e9346f6f222199609df7ab867311093c7d20e08aa7e87098c0e13a22f526`, Authenticode `NotSigned`. It reuses the existing release version and is not publishable.
- Production health: HTTP 200, database reported connected.
- Physical router, controlled clean Windows installation, real payment, and full end-to-end workflows: not tested.
