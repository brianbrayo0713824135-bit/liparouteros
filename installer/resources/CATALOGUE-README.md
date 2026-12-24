# Universal OpenWrt Firmware & Agent Build Strategy

LipaRouter OS does **not** ship one universal firmware image. Instead:

1. **Portable Agent (Recommended):** Install `router/agent/` on existing compatible OpenWrt devices via `sh router/agent/install.sh`. Run with `DRY_RUN=1` first to generate the compatibility report (`/tmp/liparouter-compat.json`) without modifying any files.
2. **Compatibility Matrix:** See [compatibility-matrix.json](./compatibility-matrix.json) for targets under investigation (`ramips/mt76x8`, `ramips/mt7621`, `mediatek/filogic`, `ath79/generic`, `ipq40xx/generic`, `ipq806x/generic`, `x86/64`).
3. **Architecture-Specific Packages / ImageBuilder:** Only build custom firmware images per individually verified target/device using OpenWrt's ImageBuilder and minimal required packages (`opennds`, `libmicrohttpd-no-ssl`, `ucode`, `uclient-fetch`, `ca-bundle`).
4. **Safety:** Never overwrite existing ISP configurations without explicit approval. Always keep UCI backups created by `install.sh`.

## Important Disclaimer
Do **not** mark any router model as fully supported until flashed, booted, and verified on physical hardware.
