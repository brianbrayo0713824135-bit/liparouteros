# Web router installation wizard

## Current flow

1. An authenticated ISP administrator opens **My Routers → Add router**.
2. The form collects the router name, location, optional description/contact, intended deployment type, and an optional known model. The API derives the organisation from the administrator session.
3. `POST /api/routers` creates a UUID-backed tenant router record, stores a hash of a one-time pairing code, and returns the plaintext code once. The code has 128 random bits, is 26 characters in an unambiguous Base32 alphabet, and expires after 15 minutes.
4. The page displays the router ID and installation details and provides a clipboard copy action. Clipboard failures are surfaced and the code remains selectable for manual copy.
5. The Windows installer verifies the code with `POST /api/router/pairing/verify` over HTTPS before accepting a local router address. The response contains only the registered router's display identity and expiry; it does not disclose an organisation ID or device credential.
6. The administrator can revoke an unconsumed code via `DELETE /api/routers/{id}/pairing-code`. This is tenant-scoped and administrator-only, and is audited.
7. The dashboard refreshes pairing and installation state using the authenticated tenant-scoped `GET /api/routers` endpoint. It does not infer a successful install from registration.
8. When pairing is confirmed, the dashboard hides the consumed code and continues refreshing until the first authenticated heartbeat advances the record to `ACTIVE` (or a still-pending code expires).

## Evidence-backed states

- Code creation sets `PAIRING_CODE_ISSUED`.
- Agent pairing sets `PAIRING_COMPLETED` only after the cloud accepts the one-use code and issues the router credential.
- The first authenticated sync advances the record to `FIRST_HEARTBEAT_RECEIVED`; a subsequent authenticated sync advances it to `ACTIVE`.
- Revoking a pending code sets registration to `cancelled` and installation to `CANCELLED`.
- Firmware-installation states are not emitted because there is no approved firmware and flashing is disabled.

Pairing verification and redemption are rate-limited to 10 requests per client address per minute. The address is taken from the final proxy-appended `X-Forwarded-For` entry, validated as an IP, and stored only as an HMAC hash using `SESSION_SECRET`. No code is logged.

## Release and test limits

- The installer download action is visibly disabled because no current signed and hardware-verified release exists.
- Cloud route rendering, type checking, and unit tests pass locally. No authenticated browser registration, live verification API call, tenant-isolation test, or physical router pairing was run.
- Production is missing migrations 005, 006, and 007. The migrations were applied and inspected on a temporary Neon branch, including an idempotency rerun, then discarded. Production was not modified.
- The current-source v2.0.0 Windows package builds and passes the resource smoke test, but has not been installed or launched. The currently installed/inspected v2.0.0 application predates the new HTTPS verification flow.
