# Router polling protocol

## Current request/response

- Endpoint: `POST /api/router/sync` over HTTPS.
- Authentication: `Authorization: Bearer <router-specific-secret>`. The server hashes and compares the secret, requires an active credential and paired router, and checks the submitted device UUID when one is bound.
- Request: router UID/device UUID, observed hardware, firmware and agent build identifiers, WAN state, resource counters, uptime, session counts, and up to 200 events.
- Server ownership: router ID and organisation ID are resolved from the authenticated credential. Body-supplied organisation IDs are not used.
- Response: server time, desired configuration/version, accepted/rejected event counts, and a voucher cache filtered to sold vouchers in that organisation.
- Heartbeat freshness: dashboard online state is derived from paired routers with an authenticated heartbeat in the last 90 seconds.

## Agent behavior in source

- `init.d/liparouter-sync` starts the supervised daemon at boot.
- `daemon.sh` starts at 30 seconds and doubles retry delay up to 300 seconds after failures.
- The event queue is stored under `/etc/liparouter`; pending batches are retained across failed syncs. Event IDs are generated from the router UUID source where available.
- The sync script has a single-process lock, sends at most 200 queued events per request, and retains events unless the cloud confirms sync.
- Voucher redemption events are reconciled in a database transaction and deduplicated by event ID.

## Known gaps

- These scripts have passed shell syntax checks only; no OpenWrt/uCode runtime or physical router test was performed.
- The uCode queue writer has not been concurrency-tested; offline voucher policy, cache revocation, and local session enforcement need tests.
- Desired configuration is returned, but the agent does not implement a complete configuration apply/ack protocol.
- Approved remote commands and command acknowledgements are not implemented.
- Session accounting, PPPoE, FreeRADIUS, traffic shaping, and customer/session lifecycle are not integrated.
- Dashboard heartbeat/telemetry rendering is implemented in source, but no live heartbeat has populated it.
