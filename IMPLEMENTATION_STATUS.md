# LipaRouter OS implementation status

Evidence snapshot for the router-pairing release and the current dependency/CI follow-up.

## Deployment and verification

- `main` is at `8f05cf031d16ce5aeceb536950d92f22181a4630` on `origin/main`. That commit was deployed to Vercel Production.
- Additive migrations 005–007 were applied to the confirmed production Neon default branch after a pre-migration snapshot. Existing router and credential records were preserved.
- Current local changes (cloud Next.js/Zod updates, installer toolchain security updates, and CI dependency installation) are not yet committed or deployed.
- Current local verification: cloud 16/16 tests, Next production build, and production dependency audit pass; installer 20/20 tests, TypeScript check, Windows NSIS build, packaged-resource smoke, and full dependency audit pass.
- GitHub run `51692498562` failed in its cloud tests because cloud dependencies were not installed. The workflow fix is in the local diff; its new GitHub run is pending.

## Feature status

| Area | Status | Evidence / limitation |
|---|---|---|
| Public website routes | Implemented; route-checked | Production routes responded successfully in prior smoke checks. |
| Registration, login, organisation creation | Partially implemented; unverified end to end | Routes/pages build. No safe test account was used and no registration/login submission was made. |
| Tenant-scoped customer/package/voucher APIs | Partially implemented | Authenticated handlers scope records to the session organisation; no two-tenant API integration suite was run. |
| Dashboard navigation and data pages | Partially implemented | Core pages exist and build; subscription changes, router commands, full logs/session history and other operations remain incomplete. |
| Router pairing | Partially implemented; integration unverified | Pair codes are high entropy, hashed, expiring and revocable. Installer HTTPS verification and simulated SSH agent provisioning have unit coverage; no live tenant or physical-router pairing test. |
| Router identity and credentials | Partially implemented | Production schema includes router identity and hashed credentials. Physical certificate/credential provisioning is untested. |
| Router polling and telemetry | Partially implemented | HTTPS sync handler and boot service exist. Command delivery/acknowledgement and live telemetry integration are not verified. |
| Offline voucher synchronization | Partially implemented | Agent queue/retry primitives exist; disconnect/reconnect and duplicate-accounting integration tests are absent. |
| M-Pesa | Partially implemented | Provider verification code and unit tests exist; no Safaricom sandbox/production transaction was performed. |
| Subscription billing | Missing for operations | Read-only records exist; no plan change, renewal collection, or subscription payment flow. |
| Hotspot, PPPoE, FreeRADIUS, shaping/accounting | Missing / unverified | Not an integrated, tested captive-portal/PPPoE/RADIUS service. |
| Firmware catalogue and release pipeline | Not production-ready | No approved hardware profile, signed firmware artifact, or physical installation/recovery validation. |
| Windows installer | Partially implemented; package built, launch/install unverified | Current package v2.0.0 passes unit, typecheck, build and resource smoke tests. It has not been installed/launched on a clean Windows environment; it is unsigned and shares an existing release version. |
| Download centre | Safely disabled | Production `/downloads/installer` returns HTTP 503 until an approved build exists. |
| Production deployment | Deployed for commit `8f05cf0`; follow-up pending | The pushed pairing changes and migrations are live. Local dependency/CI updates are not yet deployed. |

## Installer package evidence

The latest local package is `installer/release/LipaRouter OS Installer Setup 2.0.0.exe`, 126,333,286 bytes, SHA-256 `bb30dc8e82e84a12e848477006b3305f7ab2c5b20051bcc676366e6fb3958d2d`, unsigned. The resource smoke check passed. This is not a release candidate: no clean installation, launch, upgrade/uninstall, or physical router validation was performed.

## Release decision

**Not production-ready.** Keep installer and firmware downloads disabled. Remaining software gaps include end-to-end authentication/tenant tests, complete ISP operations, real network service integration, firmware release approval, and clean Windows installer validation. Physical hardware validation is also required.
