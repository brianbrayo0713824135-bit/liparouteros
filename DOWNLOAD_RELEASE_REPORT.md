# Download release report

## Current public state

- Public page: `https://liparouteros.ispflow.co.ke/downloads`
- Public installer endpoint: `https://liparouteros.ispflow.co.ke/downloads/installer`
- Endpoint result: HTTP 503 JSON; downloads remain deliberately disabled.
- No firmware images are approved or exposed as installable.

## Existing GitHub latest release

- Release: [LipaRouter OS Installer v2.0.0](https://github.com/brianbrayo0713824135-bit/liparouteros/releases/tag/v2.0.0)
- Asset: `LipaRouter.OS.Installer.Setup.2.0.0.exe`
- Published size: 174,717,161 bytes.
- Published SHA-256: `eb5fb38120826757d211559bbba3f187c2770927bcf331e17c99de055ff48fd4`.
- Independently downloaded asset: size and SHA-256 matched GitHub metadata; `MZ` header confirmed.
- Authenticode status: `NotSigned`.
- Decision: existing asset is not the current local build and is not approved for replacement/redistribution from the download centre.

## Local build (not published)

- File: `installer/release/LipaRouter OS Installer Setup 2.0.0.exe`
- Size: 86,895,270 bytes.
- SHA-256: `e3d4d9beaf178c9f36c570210c29e7f372c47ae469da384280623b8021855c77`.
- Authenticode status: `NotSigned`.
- The package/resource smoke check passed, but the packaged app did not show a window in two launch attempts. It is not a releasable asset.

No release was created, no existing immutable release was changed, and no public link was replaced.
