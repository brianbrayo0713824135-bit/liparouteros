# Router pairing protocol

## Implemented cloud contract

1. An authenticated organisation administrator registers a router through `POST /api/routers`. The form records its name, location, optional description/contact, and intended deployment type; the server derives the organisation from the session and returns a 26-character unambiguous Base32 code containing 128 random bits. Operators are rejected.
2. The code is stored as a SHA-256 hash in `router_pairing_codes`; the database row expires after 15 minutes and records its router and organisation. The plaintext code is returned only in the creation response, with a copy action in the dashboard.
3. The installer verifies the code against `POST /api/router/pairing/verify`; this is a read-only check and does not consume it. The router agent later submits the code plus a UUID device ID and observed hardware metadata to `POST /api/router/pair`. The route locks the code/router rows, checks expiry, revocation, and one-use state, rejects an identity already assigned elsewhere, and derives organisation ownership from the pairing-code row—not the request body.
4. The server consumes the code, stores the device identity, creates a router-specific credential, stores only its hash, writes an audit event, and returns the credential once.
5. The agent stores its credential in `/etc/liparouter/config` with root-only permissions. Later syncs use `Authorization: Bearer ...`; the server resolves router and organisation from the credential lookup.
6. Dashboard credential endpoints support rotation and revocation and write audit events. Revocation deactivates credentials and marks the router revoked.

## Windows installer flow

The renderer initializes on the Pair Router view. It first sends the code to `POST /api/router/pairing/verify` over HTTPS. The verification response includes the registered router ID and display details but no organisation ID or permanent credential; verification does not consume the code. The API rate-limits checks by a keyed hash of the proxy-derived client IP. The installer then scans the local network and, after displaying the registered router, accepts the router's private/link-local IPv4 address and an SSH private-key path. The installer uses Windows OpenSSH to:

1. Reject an existing LipaRouter credential file so the router identity cannot be overwritten.
2. Upload the router agent files over the encrypted SSH stream into a unique temporary directory.
3. Run the agent's hardware detector and refuse installation when the OpenWrt target is unknown or the minimum RAM/storage check fails.
4. Transfer the pairing code over SSH input rather than including it in a command-line argument.
5. Run the agent installer, which backs up existing UCI configuration, writes the code with root-only permissions, and enables the agent service without changing network settings or firmware.
6. Request a real first sync. The installer reports success only when the router agent accepts the pairing and sync response, then removes the temporary agent directory.

The installer restricts connection addresses to private or link-local IPv4 ranges and uses SSH trust-on-first-use for host keys. The user must verify the local router address. The one-time code is consumed by the router agent; the Windows installer does not receive or store the router bearer secret.

If the first sync fails after agent installation, the installer checks whether router credentials were stored and reports that partial state. The agent retries automatically; the UI warns against re-pairing when credentials already exist.

## Required request identity

The pairing request includes `device_id`, manufacturer, model, hardware revision, optional serial/MAC, CPU architecture, OpenWrt target/subtarget, memory/storage observations, firmware/build identifiers, and agent/build identifiers. Unknown values must remain explicitly `unknown`; they must not be inferred from IP, MAC, hostname, or a partial model.

## Verification and limitations

- Installer pairing logic has automated tests with a simulated SSH transport, including failed first-sync and unknown-target cases. These are software protocol tests, not physical-router tests.
- No live cloud pairing request or two-organisation isolation test was run.
- Cloud code verification and redemption attempts are limited to 10 per proxy-derived client IP per minute; these counters use an HMAC hash and the database table from migration 007.
- Pending pairing codes can be revoked by an authenticated organisation administrator through `DELETE /api/routers/{id}/pairing-code`; this cancels the pending registration and writes an audit record.
- Production Neon has the baseline and migration additions through 004, but does not have migration 005's payment binding, migration 006's pairing/device-identity schema, or migration 007's wizard/rate-limit columns. Do not deploy these APIs until migrations are reviewed and applied to the correct branch.
- The current Windows source package passed the resource smoke test, but its pairing view has not been launched from that package or validated against a physical OpenWrt router. Windows OpenSSH and key-based root access are required.
- Dashboard QR display, pending-pair confirmation, and credential rotation/revocation controls are not fully implemented.
- No router certificate is provisioned; this protocol currently uses a high-entropy router-specific bearer credential.
- Hardware identity remains unverified without the exact device and a reliable identity source.
