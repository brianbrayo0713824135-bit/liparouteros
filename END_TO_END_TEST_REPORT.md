# End-to-end test report

## Run summary

| Area | Result | Evidence |
|---|---|---|
| Cloud automated tests | PASS locally | `npm test`: 16/16 tests passed, including 128-bit pairing-code generation and hashed rate-limit helper tests. |
| Cloud production build | PASS locally | `npm run build` compiled routes, checked TypeScript, and generated the Next.js production build. |
| Installer automated tests | PASS locally | `npm run test`: 20/20 tests passed. Cloud verification uses a mocked HTTPS response; SSH/router operations use a simulated transport. |
| Installer typecheck | PASS locally | `npm run typecheck` passed after the first-screen verification changes. |
| Installer current-source package build | PASS locally | Windows x64 NSIS build completed; package smoke found required resources. The EXE is unsigned and has not been installed or launched. |
| Web router registration/copy/revoke | NOT run end to end | UI and tenant-scoped API code build. No authenticated test ISP account was used; no code was created, copied, or revoked against a running database. |
| Installer HTTPS code verification | Unit-tested with mocked responses | Valid router metadata, malformed input/response, network failure, expired/used codes, and rate-limit responses are covered. No live API request was made. |
| Physical discovery/backup/firmware/install | BLOCKED | No dedicated test router; firmware installation remains disabled. |
| Heartbeat and dashboard update | NOT run end to end | The existing authenticated sync contract transitions installation state from pairing to first heartbeat and active. No physical agent or production API call was tested. |
| Production migrations/deployment | NOT done | Migrations 005-007 passed on a temporary Neon branch and were discarded. Production was not changed; no push or Vercel deployment was triggered. |

## Migration evidence

The combined migrations 005-007 were applied on temporary Neon branch `br-lively-frog-bg3zn1qa`. The expected payment, router identity, installation metadata/state, revocation, and pairing rate-limit schema was inspected. Migration 007 was reapplied successfully with `IF NOT EXISTS` statements. The temporary branch was then discarded. The parent production branch was not modified.

## Overall

The software-side web registration and installer verification paths are implemented in local source, but the full web-to-installer-to-router workflow is **not end-to-end verified**. Production deployment and public downloads must remain gated on migration approval/application, a rebuilt and tested Windows package, live tenant-isolation/API tests, and exact hardware validation.
