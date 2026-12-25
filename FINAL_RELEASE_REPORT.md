# Final release report

## Decision

**NOT RELEASED — production acceptance criteria are not met.** Keep the public installer download disabled and do not publish unverified firmware.

| Requirement | Result | Evidence |
|---|---|---|
| Cloud automated tests/build | PASS locally | 16 tests passed; Next.js production build passed on the current worktree. |
| Cloud dependency audit | PASS locally | `npm audit --omit=dev` reports zero vulnerabilities. |
| Installer tests/typecheck | PASS locally | 20 tests passed; TypeScript check passed. Network verification and SSH tests are simulated/mocked. |
| Installer package/resources | PASS for build smoke only | Current-source Windows NSIS package built; packaged-resource smoke passed. |
| Installer clean install/launch/uninstall | NOT TESTED | Current package has not been installed/launched on a clean Windows environment. |
| Installer security audit | PASS locally | Full installer dependency audit reports zero vulnerabilities. |
| GitHub CI | PENDING FIX VERIFICATION | Run `51692498562` failed due to missing cloud dependency installation; local workflow fix awaits a fresh run. |
| Production deployment | PASS for prior commit only | `8f05cf0` is deployed; current local changes are not yet deployed. |
| Production download safety | PASS | `/downloads/installer` returns HTTP 503, keeping unapproved assets unavailable. |
| Firmware compatibility/release | FAIL | No exact physical profile or firmware artifact is approved. |
| Router pairing/polling | PARTIAL / UNVERIFIED | Pairing wizard and agent provisioning path have unit coverage; live cloud pairing, tenant integration and physical heartbeat were not tested. |
| ISP operations/payment/network services | PARTIAL / FAIL | No full payment activation, Hotspot, PPPoE, RADIUS or accounting workflow test. |
| Physical hardware | HARDWARE VALIDATION REQUIRED | No exact supported router was available. |

## Identifiers and artifact

- Deployed commit: `8f05cf031d16ce5aeceb536950d92f22181a4630`.
- New release: none. No immutable release was changed.
- Local test package: `installer/release/LipaRouter OS Installer Setup 2.0.0.exe`, 126,333,286 bytes, SHA-256 `bb30dc8e82e84a12e848477006b3305f7ab2c5b20051bcc676366e6fb3958d2d`.
- Code signing: unsigned; no valid signing certificate was configured.
- Public installer endpoint: `https://liparouteros.ispflow.co.ke/downloads/installer` (HTTP 503; intentionally disabled).
- Database migrations 005–007: applied to production after a pre-migration snapshot; existing router and credential records were preserved.

The package checksum is local build evidence only, not a published or approved release checksum. The final acceptance condition is not met.
