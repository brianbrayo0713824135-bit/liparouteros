# Hardware compatibility

## Verified profiles

**None.** No exact model and hardware revision has passed physical validation. No router was available for discovery, firmware installation, reboot, recovery, wireless/Ethernet, Hotspot, PPPoE, or load testing.

The compatibility matrix lists investigatory target families such as `ramips/mt76x8`, `ramips/mt7621`, `mediatek/filogic`, `ath79/generic`, `ipq40xx/generic`, `ipq806x/generic`, and `x86/64`. Those are not installable device approvals. Target-family similarity does not establish model/revision compatibility.

## Installer policy

The installer requires exact manufacturer, model, hardware revision, architecture, OpenWrt target and subtarget plus a `verified` catalogue status before selecting an image. Unknown or mismatched identity is rejected. The current catalogue contains no approved release, so installation is disabled.

## Required physical validation record

For each future profile, record exact model/revision, serial/build metadata, source image, installation method, pre-install backup, checksum/signature, install result, reboot time, firmware identity, LAN/WAN/Wi-Fi, agent pairing/heartbeat, recovery procedure and test operator/date. Do not advertise the profile until this record passes.
