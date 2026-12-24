# End-to-end integration report

| Workflow | Result | Evidence |
|---|---|---|
| A — New ISP | FAIL / not run end to end | Production registration/login pages return HTTP 200. No test organisation was created and no valid login submitted. Router-code creation is implemented but was not called against a test account. |
| B — Router onboarding | PARTIAL / HARDWARE VALIDATION REQUIRED | The Windows installer now has a pairing wizard and SSH agent-deployment path. Unit tests use a simulated SSH transport only; no live cloud pairing, tenant assignment, physical router, or first heartbeat was tested. Production is missing migrations 005/006. |
| C — Router monitoring | FAIL / protocol unverified | Authenticated sync and telemetry code builds. No live router heartbeat, telemetry update, disconnect transition, reconnect, or duplicate-event test was run. |
| D — ISP operations | FAIL / partial APIs | Customer/package/voucher CRUD and M-Pesa STK/callback code exist. No safe test account, Safaricom sandbox transaction, captive portal, PPPoE, RADIUS, or accounting test was run. |
| E — Production downloads | PASS for safe gate; FAIL for release delivery | Download page is live and describes disabled distribution. Correct route `/downloads/installer` returns HTTP 503 JSON. Existing GitHub v2.0.0 EXE was downloaded and matched its published size/hash, but is stale for current source and unsigned. |

Cloud tests/build, installer tests/typecheck/renderer/NSIS build/package smoke, shell syntax, and isolated migration checks pass as described in `IMPLEMENTATION_STATUS.md`. They do not substitute for end-to-end testing.
