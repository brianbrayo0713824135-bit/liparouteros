# Final release report

## Decision

**NOT RELEASED — production acceptance criteria are not met.** Do not publish the local installer, enable the public download endpoint, apply migrations to production, or deploy this incomplete working tree.

| Requirement | Result | Evidence |
|---|---|---|
| Cloud automated tests/build | PASS locally | 16 cloud tests passed; Next.js production build passed. |
| Installer tests/typecheck | PASS locally | 20 tests and TypeScript check passed. HTTPS verification and SSH transport tests are mocked. |
| Current-source package | PASS (local build/resource smoke only) | Current-source v2.0.0 NSIS EXE built and required packaged resources were found. It has not been installed or launched. |
| Current-source install/launch | NOT TESTED | An earlier registered v2.0.0 copy rendered; it predates current code. |
| Production download safety | PASS | `/downloads/installer` returns the intended HTTP 503 JSON gate. |
| Existing release binary | Verified, not approved | v2.0.0 binary download size/hash matched GitHub metadata; unsigned and stale for current source. |
| Firmware compatibility/release | FAIL | No exact physical profile or firmware artifact approved. |
| Router pairing/polling | Partial, unverified | A first-screen Windows pairing wizard and agent provisioning path now exist in the worktree; no live cloud pairing, physical router, or tenant-isolation test. |
| ISP operations/payment/network services | Partial / FAIL | CRUD and provider verification code exist; no full payment, Hotspot, PPPoE, RADIUS, or accounting workflow test. |
| Production deployment | NOT DONE | No push, migration application, or Vercel deployment for this diff. |
| Physical hardware | HARDWARE VALIDATION REQUIRED | No exact supported router was available. |

## Release identifiers

- Verified source changes are committed on local `main`; none from this work were pushed.
- No Vercel deployment was triggered.
- New release/version: none. The local test package is `2.0.0`, matching the immutable existing release; it must not be published as a new release.
- Latest local test artifact: `installer/release/LipaRouter OS Installer Setup 2.0.0.exe`, 86,909,064 bytes, SHA-256 `b6418e5ae23d8204eade2dfa06287934871863721ce30f938fbc956cf91ebaa9`, unsigned. Its checksum was verified against the current local file; it is not an approved release.
- Latest existing GitHub release: [v2.0.0](https://github.com/brianbrayo0713824135-bit/liparouteros/releases/tag/v2.0.0).
- Public download endpoint remains disabled at `https://liparouteros.ispflow.co.ke/downloads/installer`.
- Code signing: neither inspected release asset nor local package is signed.

See the implementation, integration, blocker, production, download, installer, and hardware reports for evidence and remaining work.
