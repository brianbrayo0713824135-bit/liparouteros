#!/bin/sh
# LipaRouter OS — Universal Safe OpenWrt Installer
# Detects hardware, backs up UCI configs, checks storage/RAM, and installs
# the portable agent without overwriting existing ISP configurations.

set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
DETECT_OUT="/tmp/liparouter-compat.json"
BACKUP_DIR="/etc/liparouter/backup-$(date +%Y%m%d%H%M%S)"
DRY_RUN="${DRY_RUN:-0}"

echo "[LipaRouter OS] Running hardware & capability detection..."
sh "${SCRIPT_DIR}/detect.sh" > "$DETECT_OUT"
cat "$DETECT_OUT"

COMPATIBLE="$(sed -n 's/.*"compatible":[[:space:]]*\([a-z]*\).*/\1/p' "$DETECT_OUT")"
PROFILE="$(sed -n 's/.*"recommended_profile":[[:space:]]*"\([^"]*\)".*/\1/p' "$DETECT_OUT")"
PORTAL="$(sed -n 's/.*"captive_portal":[[:space:]]*"\([^"]*\)".*/\1/p' "$DETECT_OUT")"

if [ "$COMPATIBLE" != "true" ]; then
  echo "[LipaRouter OS] ERROR: Device does not meet minimum RAM/storage requirements." >&2
  exit 1
fi

if [ "$PORTAL" = "nodogsplash" ] || [ "$PORTAL" = "coovachilli" ]; then
  echo "[LipaRouter OS] WARNING: Existing captive portal detected ($PORTAL)." >&2
  echo "Review and disable conflicting services before enabling openNDS integration." >&2
fi

echo "[LipaRouter OS] Recommended profile: $PROFILE"

if [ "$DRY_RUN" = "1" ]; then
  echo "[LipaRouter OS] DRY_RUN=1 — skipping file installation and UCI backup."
  exit 0
fi

# Safe backup of existing UCI configs
mkdir -p "$BACKUP_DIR" /etc/liparouter /usr/libexec/liparouter /tmp/liparouter
for cfg in network wireless firewall dhcp opennds; do
  [ -f "/etc/config/$cfg" ] && cp "/etc/config/$cfg" "$BACKUP_DIR/$cfg"
done
echo "[LipaRouter OS] Backed up existing UCI configs to $BACKUP_DIR"

# Install portable agent files
cp "${SCRIPT_DIR}/detect.sh" /usr/libexec/liparouter/detect.sh
cp "${SCRIPT_DIR}/liparouter.uc" /usr/libexec/liparouter/liparouter.uc
cp "${SCRIPT_DIR}/sync.sh" /usr/libexec/liparouter/sync.sh
chmod 755 /usr/libexec/liparouter/detect.sh /usr/libexec/liparouter/liparouter.uc /usr/libexec/liparouter/sync.sh

echo "[LipaRouter OS] Agent installed (profile=$PROFILE). Existing network/ISP configs were NOT modified."
