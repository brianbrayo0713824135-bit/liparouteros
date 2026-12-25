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
mkdir -p "$BACKUP_DIR" /etc/liparouter /usr/libexec/liparouter /etc/init.d /tmp/liparouter
for cfg in network wireless firewall dhcp opennds; do
  [ -f "/etc/config/$cfg" ] && cp "/etc/config/$cfg" "$BACKUP_DIR/$cfg"
done
echo "[LipaRouter OS] Backed up existing UCI configs to $BACKUP_DIR"

# Persist a router-local identity before enabling the agent.
if [ ! -s /etc/liparouter/device-id ]; then
  if [ ! -r /proc/sys/kernel/random/uuid ]; then
    echo "[LipaRouter OS] ERROR: Kernel UUID source is unavailable; cannot create a persistent device identity." >&2
    exit 1
  fi
  cat /proc/sys/kernel/random/uuid > /etc/liparouter/device-id
  chmod 600 /etc/liparouter/device-id
fi

PAIRING_CODE_FILE="${LIPAROUTER_PAIRING_CODE_FILE:-}"
if [ -n "$PAIRING_CODE_FILE" ]; then
  if [ ! -r "$PAIRING_CODE_FILE" ]; then
    echo "[LipaRouter OS] ERROR: Pairing code file is not readable." >&2
    exit 1
  fi
  LIPAROUTER_PAIRING_CODE="$(cat "$PAIRING_CODE_FILE")"
fi

if [ -n "${LIPAROUTER_PAIRING_CODE:-}" ]; then
  if ! printf '%s' "$LIPAROUTER_PAIRING_CODE" | grep -Eiq '^[abcdefghjkmnpqrstuvwxyz23456789]{26}$'; then
    echo "[LipaRouter OS] ERROR: Pairing code must be the 26-character code shown in the ISP dashboard." >&2
    exit 1
  fi
  printf '%s' "$LIPAROUTER_PAIRING_CODE" | tr '[:lower:]' '[:upper:]' > /etc/liparouter/pairing-code
  chmod 600 /etc/liparouter/pairing-code
  [ -z "$PAIRING_CODE_FILE" ] || rm -f "$PAIRING_CODE_FILE"
fi

# Install the agent and its supervised boot service.
cp "${SCRIPT_DIR}/detect.sh" /usr/libexec/liparouter/detect.sh
cp "${SCRIPT_DIR}/liparouter.uc" /usr/libexec/liparouter/liparouter.uc
cp "${SCRIPT_DIR}/sync.sh" /usr/libexec/liparouter/sync.sh
cp "${SCRIPT_DIR}/daemon.sh" /usr/libexec/liparouter/daemon.sh
cp "${SCRIPT_DIR}/init.d/liparouter-sync" /etc/init.d/liparouter-sync
printf '%s\n' "0.3.0" > /etc/liparouter/version
chmod 755 /usr/libexec/liparouter/detect.sh /usr/libexec/liparouter/liparouter.uc \
  /usr/libexec/liparouter/sync.sh /usr/libexec/liparouter/daemon.sh /etc/init.d/liparouter-sync
/etc/init.d/liparouter-sync enable
/etc/init.d/liparouter-sync start

echo "[LipaRouter OS] Agent installed (profile=$PROFILE). Existing network/ISP configs were NOT modified."
