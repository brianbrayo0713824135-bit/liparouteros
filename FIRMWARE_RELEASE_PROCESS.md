# Firmware release process and current gate

## Current state

No firmware image is approved or available for installation. `router/build/compatibility-matrix.json` labels targets as `investigate`; it does not identify exact validated model/revision profiles. No firmware build/release workflow or signed production manifest was found. The installer fails closed and does not flash.

## Required release gate

1. Add an exact device profile: manufacturer, exact model and hardware revision, target/subtarget, architecture, image type, minimum storage, install and recovery procedures.
2. Build in a pinned OpenWrt environment with the agent/services and record source commit, toolchain, profile, build ID and logs.
3. Validate image type and target/profile metadata; produce SHA-256 and a signed manifest with a managed signing key.
4. Test install, reboot, recovery, network, agent pairing, telemetry and service behavior on that exact physical model/revision.
5. Require human approval after physical validation; publish immutable release assets and metadata only after approval.
6. Verify the public release asset by downloading it and comparing size, SHA-256, signature and compatibility metadata.
7. Expose only approved, tested artifacts through authenticated/compatible catalogue endpoints.

## Release prohibition

Do not represent the investigatory catalogue as supported firmware. Do not flash MikroTik RouterOS hardware or any unsupported/unknown profile. No firmware build, signature, compatibility, recovery, or physical-installation result is claimed by this report.
