# LipaRouter OS implementation status

This is an evidence-based snapshot of the router-pairing wizard and installer-verification work reviewed on local `main`. The verified changes are committed locally; none have been pushed or deployed.

| Area | Status | Evidence / limitation |
|---|---|---|
| Public website routes | Implemented, route-checked | Production returned HTTP 200 for `/`, `/downloads`, `/login`, and `/register`. The live login page was inspected without submitting credentials; registration and login are not verified. |
| Registration, login, organisation creation | Partially implemented; unverified end to end | Cloud routes and pages build. No safe test account was used and no production registration/login was submitted. |
| Tenant-scoped customer/package/voucher APIs | Partially implemented | Authenticated handlers scope records to the session organisation; selected package joins were tightened. No two-tenant API integration suite was run. |
| Dashboard navigation and data pages | Partially implemented | Sidebar destinations exist; metrics/detail views build. Subscription changes, router commands, full logs/session history and several requested operations are absent. |
| Router pairing | Partially implemented; integration unverified | Newly generated codes encode 128 random bits; web registration collects site metadata and supports copy/revoke. Installer source verifies codes over HTTPS before SSH. Cloud paths rate-limit verification/redemption, bind device IDs to the code's tenant, and keep credentials server-resolved. Unit tests pass; no live tenant/API or physical-router test. |
| Router identity and credentials | Partially implemented | Schema and APIs store device identity and hashed router-specific credentials. No physical device/certificate provisioning was tested. |
| Router polling and telemetry | Partially implemented | HTTPS sync handler, telemetry fields, queued event handling and a boot service exist. No live router or protocol integration test was run; command delivery/acknowledgement is absent. |
| Offline voucher synchronization | Partially implemented | Agent persists a local queue and retries with capped backoff; cloud only returns sold vouchers. No race, disconnect/reconnect, or hardware test was run. |
| M-Pesa STK and callback verification | Partially implemented | Tenant-scoped configuration and provider STK-query verification are implemented; unit tests pass. No Safaricom sandbox/production transaction was run. |
| Subscription billing | Missing for operations | Read-only plan/subscription/payment records exist. No plan change, renewal collection, or subscription payment flow exists. |
| Hotspot, PPPoE, FreeRADIUS, shaping/accounting | Missing / unverified | A voucher portal page and agent primitives exist; they are not an integrated, tested captive-portal/PPPoE/RADIUS service. |
| Firmware catalogue and release pipeline | Missing for production release | Catalogue profiles are marked `investigate`; no verified images, signing pipeline, approval workflow, or published firmware were found. |
| Windows installer | Partially implemented; current-source launch/install unverified | Current source has first-screen HTTPS pairing-code verification, 20 unit tests pass with mocked cloud/SSH, and typecheck/package-resource smoke pass. The newly packaged current-source v2.0.0 EXE was not installed/launched. No clean install/uninstall or live pairing test. |
| Download centre | Safely disabled | Production `/downloads/installer` returns HTTP 503 JSON until an approved build exists. Existing GitHub v2.0.0 asset is not approved for this source. |
| Production deployment of this working tree | Blocked / not done | Production Neon lacks additions from migrations 005-007. The combined migrations passed on a temporary branch, which was discarded. No production migration, push, or Vercel deployment was triggered. |

## Verification run

- Cloud: 16 tests passed; latest `next build` completed successfully.
- Installer: 20 tests passed; TypeScript check, current-source NSIS package build, and package-resource smoke passed. Verification tests use mocked HTTPS responses; agent pairing tests use simulated SSH.
- Router scripts: `sh -n` passed for the shell scripts and init service; both device catalogue JSON files parsed.
- Migration runner uses `db/schema.sql` as its baseline (there is no `001_initial_schema.sql` file) and migrations 002–007. Production has not received 005-007. The combined migrations were applied and inspected on a temporary Neon branch, migration 007 was reapplied, and that branch was discarded.
- Current-source local Windows test artifact is version 2.0.0, 86,909,064 bytes, SHA-256 `b6418e5ae23d8204eade2dfa06287934871863721ce30f938fbc956cf91ebaa9`, Authenticode `NotSigned`. It shares the published release version, has not been installed/launched, and is not publishable.
- Production health: HTTP 200, database reported connected.
- Physical router, controlled clean Windows installation, real payment, and full end-to-end workflows: not tested.
