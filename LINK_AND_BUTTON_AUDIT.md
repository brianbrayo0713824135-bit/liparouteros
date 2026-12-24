# Link and button audit

This audit covers the main dashboard, installer, and download controls inspected in source. It is not a claim that every public-site control or every authenticated workflow was browser-tested.

| Control/page | Destination or operation | Auth/permission | State |
|---|---|---|---|
| Dashboard sidebar | Overview, routers, customers, packages, vouchers, subscription, M-Pesa settings | Session-protected routes; API permissions apply | Routes exist and build; authenticated click-through not tested. |
| Add router | `POST /api/routers`, returns one-use code | Session; operators denied | UI/API implemented; no safe tenant integration test. Code must be manually entered in the installer; no QR flow. |
| Router details/config save | `GET/PATCH /api/routers/{id}` | Session and organisation scope | Implemented in source; no live router apply/ack. |
| Router credential rotation/revocation | `POST/DELETE /api/routers/{id}/credentials` | Session; operators denied | API exists; no dashboard controls. Rotation requires manual credential update and is not an installer workflow. |
| Customer CRUD/search/suspend | `/api/customers` | Session and tenant scope | Controls wired to API in source; no two-tenant test. Customer session-history controls are missing. |
| Package create/edit/delete | `/api/packages` | Session and tenant scope | Controls wired to API in source; no router enforcement test. |
| Voucher generate/search/filter | `/api/vouchers` | Session and tenant scope | Controls wired to API; unsold voucher is now excluded from router cache/redeem paths. No payment/sale UI or CSV export. |
| M-Pesa configure/test/STK | `/api/settings/mpesa`, `/test`, `/api/payments/mpesa/stk` | Session; production STK requires explicit confirmation | Source and unit tests exist; no live provider transaction. Callback verifies with Daraja before recording success. |
| Subscription | `/api/subscription` | Session; organisation-scoped payment history | Read-only display. Upgrade/downgrade is visibly unavailable; no charge action. |
| Installer scan/inspect | Local TCP/HTTP/ARP probing | Local machine; no cloud auth | Real probing code; no router network test. Identity can remain unknown. |
| Installer backup | SSH command to router `/tmp/liparouter-backup.tar.gz` | Router SSH access | Described in UI; not tested on a router and does not download the archive to the PC. |
| Installer firmware install | Disabled control with reason | N/A | Correctly disabled: no approved firmware or real install/reboot verification. |
| Installer open router dashboard | Opens `/dashboard/routers` in the system browser | ISP dashboard session required in browser | Wired to a fixed HTTPS URL; not authenticated in this UI session. |
| Installer pairing | SSH agent transfer/detection/install, then router agent `POST /api/router/pair` and first `/api/router/sync` | User confirms; private/link-local IPv4; key-based root SSH; one-use code created by an authenticated ISP admin | Source initializes the Pair Router view; simulated transport tests pass. The installed GUI launch was observed, but no pairing control was used. Live cloud response, physical device, tenant assignment, and heartbeat are unverified; production lacks migrations 005/006. |
| Public download | `/downloads/installer` | Public | Safely returns HTTP 503 JSON until a validated release exists; no EXE is returned. |
| Logout | `/api/auth/logout` | Session | API route exists; not tested in an authenticated browser session. |
