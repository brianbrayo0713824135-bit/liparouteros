# Windows installer test report

## Local build

- Package version: `2.0.0` (same version as the existing immutable GitHub release; not a new release).
- Target: Windows x64 NSIS, Electron 33.4.11.
- Build: `npm run build` succeeded.
- Tests: 11/11 installer tests passed; TypeScript check passed; Vite renderer build and Electron main/preload/pairing syntax checks passed.
- Package smoke: passed. `app.asar`, main/preload/compatibility/pairing entries, renderer entry, device catalogue, compatibility matrix, icon, and all required router-agent scripts were found.
- Local artifact: `installer/release/LipaRouter OS Installer Setup 2.0.0.exe`
- Size: 86,907,719 bytes.
- SHA-256: `a740e9346f6f222199609df7ab867311093c7d20e08aa7e87098c0e13a22f526`
- Authenticode: `NotSigned`; package configuration disables signing. Electron Builder also reported use of its default Windows application icon.

## Pairing-flow coverage

- The renderer initializes on the Pair Router view. Pairing logic validates a single-use code and private-network IPv4 address, uses key-based Windows OpenSSH, rejects existing enrollment and unknown OpenWrt targets, installs the bundled agent, and requires a successful agent sync before reporting success.
- Seven pairing tests use a simulated SSH transport to cover success, first-sync failure, invalid input, an unknown target, existing enrollment, public-address rejection, and missing OpenSSH. They are not physical-device tests.
- Windows OpenSSH and key-based router access are required. No real router, live production pairing endpoint, tenant assignment, or first heartbeat was tested. Production Neon is missing migrations 005/006, so production pairing is not safe to deploy.

## Launch/install tests

- Two earlier unpacked-app launch attempts and one earlier package launch produced no visible window; the process was not running afterward. In this turn, the NSIS setup UI displayed installation options. During inspection, user input was detected and the UI later showed an Installing screen; I did not click Next. A read-only check then found a registered all-users installation under `C:\Program Files\LipaRouter OS Installer`.
- Launching that registered installation displayed the v2.0.0 application interface (Electron 33.4.11, Windows x64). Firmware Catalogue content and the no-approved-firmware safety notice were visible. The GUI launch succeeded, but the installed copy's provenance was not confirmed and the initial selected view may have changed before observation.
- Startup test for the registered installed copy: **PASS (window rendered)**. Controlled installation of the latest local package, first-screen pairing view, and pairing actions remain unverified; no startup root cause was established for the earlier failed launches.
- The installed application was left installed and running as requested. No clean Windows install, upgrade, restart persistence, uninstall, or SmartScreen/signature test was completed.
- Physical discovery, backup, agent deployment, firmware download, flashing, reboot detection, and first heartbeat were not end-to-end tested. Firmware installation remains visibly disabled.

## Release decision

This is a local test artifact only. Do not publish or replace any download link. It shares version `2.0.0` with the existing release, is unsigned, and has not passed launch/install gates.
