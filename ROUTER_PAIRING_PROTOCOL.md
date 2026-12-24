# Router pairing protocol

## Implemented cloud contract

1. An authenticated organisation administrator creates a router through `POST /api/routers`. Operators are rejected. The server creates the router under the administrator's session organisation and returns a 24-character uppercase hexadecimal pairing code.
2. The code is stored as a hash in `router_pairing_codes`; the database row expires after 15 minutes and records its router and organisation. The plaintext code is returned only in the creation response.
3. The router agent submits the code plus a UUID device ID and observed hardware metadata to `POST /api/router/pair`. The route locks the code/router rows, checks expiry and one-use state, rejects an identity already assigned elsewhere, and derives organisation ownership from the pairing-code row—not the request body.
4. The server consumes the code, stores the device identity, creates a router-specific credential, stores only its hash, writes an audit event, and returns the credential once.
5. The agent stores its credential in `/etc/liparouter/config` with root-only permissions. Later syncs use `Authorization: Bearer ...`; the server resolves router and organisation from the credential lookup.
6. Dashboard credential endpoints support rotation and revocation and write audit events. Revocation deactivates credentials and marks the router revoked.

## Required request identity

The pairing request includes `device_id`, manufacturer, model, hardware revision, optional serial/MAC, CPU architecture, OpenWrt target/subtarget, memory/storage observations, firmware/build identifiers, and agent/build identifiers. Unknown values must remain explicitly `unknown`; they must not be inferred from IP, MAC, hostname, or a partial model.

## Verification and limitations

- The pairing and migration code builds; the schema change was applied and inspected on a temporary Neon branch, then discarded.
- No live cloud pairing request or two-organisation isolation test was run.
- The dashboard can create a code but has no QR display, pending confirmation workflow, credential rotation/revocation controls, or installer integration.
- The Windows installer does not submit pairing requests or install returned credentials.
- No router certificate is provisioned; this protocol currently uses a high-entropy router-specific bearer credential.
- Hardware identity remains unverified without the exact device and a reliable identity source.
