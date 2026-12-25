# Windows installer test report

## Local build

- Package version: `2.0.0` (same version as the existing immutable GitHub release; not a new release).
- Target: Windows x64 NSIS, Electron 33.4.11.
- Build: `npm run build` succeeded.
- Current-source tests: 20/20 installer tests passed; TypeScript check passed. Cloud verification uses mocked HTTPS responses; SSH transport is simulated.
- Current-source package: `npm run build` succeeded; `npm run test:package` found required packaged resources.
- Local artifact: `installer/release/LipaRouter OS Installer Setup 2.0.0.exe`
- Size: 86,909,064 bytes.
- SHA-256: `b6418e5ae23d8204eade2dfa06287934871863721ce30f938fbc956cf91ebaa9`
- Authenticode: `NotSigned`; package configuration disables signing. Electron Builder also reported use of its default Windows application icon.

## Pairing-flow coverage

- The current renderer source verifies a 26-character code through the cloud HTTPS endpoint before displaying router details or proceeding to SSH. It then validates private/link-local addressing, refuses an already enrolled router or unknown target, and requires a successful first sync before reporting pairing success.
- Current unit coverage includes valid/malformed/expired/used/rate-limited/cloud-error code verification and simulated SSH success/failure, invalid input, unknown target, enrollment, public-address and missing-OpenSSH cases. It does not prove physical-device behavior.
- No live production pairing endpoint, tenant assignment, or first heartbeat was tested. Production Neon is missing migrations 005-007, so these APIs are not deployable.

## Launch/install tests

- Two earlier unpacked-app launch attempts and one earlier package launch produced no visible window; the process was not running afterward. In this turn, the NSIS setup UI displayed installation options. During inspection, user input was detected and the UI later showed an Installing screen; I did not click Next. A read-only check then found a registered all-users installation under `C:\Program Files\LipaRouter OS Installer`.
- Launching that registered installation displayed the v2.0.0 application interface (Electron 33.4.11, Windows x64). Firmware Catalogue content and the no-approved-firmware safety notice were visible. The GUI launch succeeded, but the installed copy's provenance was not confirmed and the initial selected view may have changed before observation.
- Startup test for the previously registered v2.0.0 copy: **PASS (window rendered)**. This copy predates the current HTTPS verification source. Controlled installation of the latest source package, first-screen verification, and pairing actions remain unverified; no startup root cause was established for earlier failed launches.
- The newly packaged current-source EXE was not installed or launched. The previously registered application was left installed and running; it is not evidence that the new package launches.
- The installed application was left installed and running as requested. No clean Windows install, upgrade, restart persistence, uninstall, or SmartScreen/signature test was completed.
- Physical discovery, backup, agent deployment, firmware download, flashing, reboot detection, and first heartbeat were not end-to-end tested. Firmware installation remains visibly disabled.

## Release decision

This is a local test artifact only. Do not publish or replace any download link. It shares version `2.0.0` with the existing release, is unsigned, and has not passed launch/install gates.
