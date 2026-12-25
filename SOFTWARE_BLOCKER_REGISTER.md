# Software blocker register

| Priority | Blocker | Evidence / release impact |
|---|---|---|
| P0 | No verified firmware/profile pipeline | Catalogue profiles remain investigatory; no signed artifact, approval workflow, exact-device install or recovery test. |
| P0 | Windows installer is not release-ready | Current-source v2.0.0 package builds and contains expected resources, but is unsigned and has not passed clean installation, launch, upgrade/uninstall, firmware workflow or physical pairing tests. |
| P0 | Router service integration is incomplete | No tested captive portal, PPPoE, FreeRADIUS, accounting, expiry/FUP enforcement, remote command/ack protocol, or offline policy. |
| P0 | End-to-end tenant/security integration tests are absent | Existing tests are unit-level; no two-tenant isolation, live pairing, revocation, router sync, or payment integration suite was run. |
| P1 | Registration/login not submitted against a safe test environment | Live pages are reachable, but no test account was available and no account was created. |
| P1 | Dashboard operations remain incomplete | Subscription billing/plan changes, complete session/traffic/log/firmware views, voucher export and end-to-end payment activation remain unverified or absent. |
| P1 | Current CI run failed; local workflow fix awaits rerun | Run `51692498562` failed because the cloud test job did not install cloud dependencies. The local workflow now runs `npm ci` in `cloud`; a push-triggered CI run is pending. |
| P1 | Production proxy client-IP semantics need verification | Rate limiting uses the final `X-Forwarded-For` entry and passes unit tests; production proxy behavior has not been independently verified. |
| P1 | Current installer package launch/install remains unverified | Package resource smoke passed; no current-source clean install/launch or uninstall test. |
| P2 | Unauthenticated installer route spelling is not the public endpoint | `/api/installer/download` is not the implemented public route; `/downloads/installer` is the correct route and intentionally returns HTTP 503. |

Production migrations 005–007 are applied on the confirmed Neon default branch after a pre-migration snapshot; existing router and credential records were preserved. They are not a remaining deployment blocker.

These software blockers are in addition to **physical hardware validation required** for exact-device discovery, firmware installation/recovery, wireless/Ethernet operation, and traffic/accounting under load.
