# Hardware validation checklist

No physical router was available. Every item below remains **HARDWARE VALIDATION REQUIRED**.

- [ ] Select and record exact manufacturer, model and hardware revision.
- [ ] Confirm serial, management MAC, CPU architecture, OpenWrt target/subtarget, RAM and flash from the actual device.
- [ ] Confirm the exact firmware image profile and verify signature and SHA-256.
- [ ] Record configuration backup and obtain explicit operator consent before changing configuration.
- [ ] Install using the device-specific supported method; do not use a generic image or RouterOS image.
- [ ] Verify reboot, firmware/build identity, LAN, WAN, Ethernet and Wi-Fi.
- [ ] Verify agent starts on boot, device UUID persists, credentials are protected and pairing binds to the intended organisation.
- [ ] Verify authenticated heartbeat, telemetry, offline transition, queue/reconnect, idempotency and revocation.
- [ ] Verify Hotspot portal, paid voucher redemption, limits/expiry, PPPoE, RADIUS, accounting, shaping and session termination.
- [ ] Verify recovery/rollback on the exact hardware.
- [ ] Attach dated logs and test evidence; only then mark that exact profile verified.
