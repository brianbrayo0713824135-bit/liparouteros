# Windows installer test report

## Local build

- Package version: `2.0.0` (same version as the existing immutable GitHub release; not a new release).
- Target: Windows x64 NSIS, Electron 33.4.11.
- Build: `npm run build` succeeded.
- Tests: 4/4 compatibility tests passed; TypeScript check passed; Vite renderer build passed.
- Package smoke: passed. `app.asar`, main/preload/compatibility entries, renderer entry, device catalogue, compatibility matrix, icon resource, and non-empty setup EXE were found.
- Local artifact: `installer/release/LipaRouter OS Installer Setup 2.0.0.exe`
- Size: 86,895,270 bytes.
- SHA-256: `e3d4d9beaf178c9f36c570210c29e7f372c47ae469da384280623b8021855c77`
- Authenticode: `NotSigned`; package configuration disables signing. Electron Builder also reported use of its default Windows application icon.

## Launch/install tests

- First unpacked-app launch: no visible window; app was no longer running.
- After adding visible startup-failure reporting and rebuilding, a second approved launch also produced no visible window; app was not running afterward.
- No startup log was found in the expected application-data log locations. Startup/interface test: **FAIL**.
- No clean Windows install, upgrade, restart persistence, uninstall, or SmartScreen/signature test was completed.
- Discovery, backup, pairing, firmware download, flashing, reboot detection, and first heartbeat were not end-to-end tested. Firmware installation remains visibly disabled.

## Release decision

This is a local test artifact only. Do not publish or replace any download link. It shares version `2.0.0` with the existing release and has not passed launch/install gates.
