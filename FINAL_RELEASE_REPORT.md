# Final release report

## Decision

**NOT RELEASED — production acceptance criteria are not met.** Do not publish the local installer, enable the public download endpoint, apply migrations to production, or deploy this incomplete working tree.

| Requirement | Result | Evidence |
|---|---|---|
| Cloud automated tests/build | PASS locally | 14 cloud tests passed; Next.js production build passed. |
| Installer tests/typecheck/renderer/package | PASS locally | 11 installer tests, TypeScript, renderer, Windows x64 NSIS build and package-resource checks passed. Pairing tests use simulated SSH transport. |
| Installer launch | PASS for registered copy; clean install unverified | The installed Windows copy rendered its v2.0.0 interface. Setup progressed amid detected user input, so provenance and a controlled clean installation are unverified; no clean uninstall test. |
| Production download safety | PASS | `/downloads/installer` returns the intended HTTP 503 JSON gate. |
| Existing release binary | Verified, not approved | v2.0.0 binary download size/hash matched GitHub metadata; unsigned and stale for current source. |
| Firmware compatibility/release | FAIL | No exact physical profile or firmware artifact approved. |
| Router pairing/polling | Partial, unverified | A first-screen Windows pairing wizard and agent provisioning path now exist in the worktree; no live cloud pairing, physical router, or tenant-isolation test. |
| ISP operations/payment/network services | Partial / FAIL | CRUD and provider verification code exist; no full payment, Hotspot, PPPoE, RADIUS, or accounting workflow test. |
| Production deployment | NOT DONE | No push, migration application, or Vercel deployment for this diff. |
| Physical hardware | HARDWARE VALIDATION REQUIRED | No exact supported router was available. |

## Release identifiers

- Local `main` is based on `dc3c9a45e3490d6e8c79ef0a1e573bfa85c82576` and includes the verified pairing follow-up commit; no source changes from this work have been pushed.
- Branch: `main` contains local commits ahead of `origin/main`; no Vercel deployment was triggered.
- New release/version: none. The local test package is `2.0.0`, matching the immutable existing release; it must not be published as a new release.
- Latest local test artifact: `installer/release/LipaRouter OS Installer Setup 2.0.0.exe`, 86,907,719 bytes, SHA-256 `a740e9346f6f222199609df7ab867311093c7d20e08aa7e87098c0e13a22f526`, unsigned. Its checksum was verified against the current local file; it is not an approved release.
- Latest existing GitHub release: [v2.0.0](https://github.com/brianbrayo0713824135-bit/liparouteros/releases/tag/v2.0.0).
- Public download endpoint remains disabled at `https://liparouteros.ispflow.co.ke/downloads/installer`.
- Code signing: neither inspected release asset nor local package is signed.

See the implementation, integration, blocker, production, download, installer, and hardware reports for evidence and remaining work.
