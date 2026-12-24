#!/bin/sh
# LipaRouter OS — Universal OpenWrt Hardware & Capability Detection
# Uses native OpenWrt interfaces (/etc/os-release, ubus, uci, /proc, opkg/apk)
# with zero hardcoded router models, interface names, or architectures.

set -eu

json_escape() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g' | tr -d '\r\n'
}

MANUFACTURER="unknown"
MODEL="unknown"
HW_REV="unknown"
SERIAL_NUMBER=""
DEVICE_ID="unknown"
CPU_ARCH="$(uname -m 2>/dev/null || echo unknown)"
CPU_MODEL="unknown"
OPENWRT_VER="unknown"
OPENWRT_TARGET="unknown"
OPENWRT_SUBTARGET="unknown"
KERNEL_VER="$(uname -r 2>/dev/null || echo unknown)"
RAM_KB=0
RAM_AVAILABLE_KB=""
FLASH_FREE_KB=0
FLASH_TOTAL_KB=0
FIREWALL_TYPE="unknown"
CAPTIVE_PORTAL="none"
WAN_IFACE="unknown"
WAN_DEVICE="unknown"
WAN_STATUS="unknown"
WAN_RX_BYTES=""
WAN_TX_BYTES=""
LAN_IFACE="unknown"
WIFI_IFACES=""
MANAGEMENT_MAC=""
CONNECTED_USERS=""
UPTIME_SECONDS=0

[ -r /etc/liparouter/device-id ] && DEVICE_ID="$(cat /etc/liparouter/device-id)"
[ -r /tmp/sysinfo/manufacturer ] && MANUFACTURER="$(cat /tmp/sysinfo/manufacturer)"
[ "$MANUFACTURER" = "unknown" ] && [ -r /sys/firmware/devicetree/base/manufacturer ] && \
  MANUFACTURER="$(tr -d '\000' < /sys/firmware/devicetree/base/manufacturer)"
[ -r /tmp/sysinfo/hardware_revision ] && HW_REV="$(cat /tmp/sysinfo/hardware_revision)"
[ -r /etc/liparouter/hardware_revision ] && HW_REV="$(cat /etc/liparouter/hardware_revision)"
[ -r /sys/firmware/devicetree/base/serial-number ] && \
  SERIAL_NUMBER="$(tr -d '\000' < /sys/firmware/devicetree/base/serial-number)"
[ -r /proc/uptime ] && UPTIME_SECONDS="$(awk '{print int($1)}' /proc/uptime)"

# Board info via ubus (preferred on OpenWrt)
if command -v ubus >/dev/null 2>&1; then
  BOARD_JSON="$(ubus call system board 2>/dev/null || true)"
  if [ -n "$BOARD_JSON" ]; then
    MODEL="$(printf '%s' "$BOARD_JSON" | sed -n 's/.*"model"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1)"
    [ -z "$MODEL" ] && MODEL="unknown"
    OPENWRT_VER="$(printf '%s' "$BOARD_JSON" | sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1)"
    [ -z "$OPENWRT_VER" ] && OPENWRT_VER="unknown"
    OPENWRT_TARGET="$(printf '%s' "$BOARD_JSON" | sed -n 's/.*"target"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1)"
    [ -z "$OPENWRT_TARGET" ] && OPENWRT_TARGET="unknown"
  fi
  if [ "$OPENWRT_TARGET" != "unknown" ] && [ "${OPENWRT_TARGET#*/}" != "$OPENWRT_TARGET" ]; then
    OPENWRT_SUBTARGET="${OPENWRT_TARGET#*/}"
  fi
fi

# Fallback to /etc/os-release
if [ "$OPENWRT_VER" = "unknown" ] && [ -f /etc/os-release ]; then
  . /etc/os-release
  OPENWRT_VER="${VERSION_ID:-unknown}"
  [ -n "${OPENWRT_ARCH:-}" ] && CPU_ARCH="$OPENWRT_ARCH"
fi

# CPU model
if [ -f /proc/cpuinfo ]; then
  CPU_MODEL="$(grep -m1 -E '^(model name|system type|Processor|Hardware)' /proc/cpuinfo 2>/dev/null | cut -d: -f2- | sed 's/^[[:space:]]*//' || true)"
  [ -z "$CPU_MODEL" ] && CPU_MODEL="unknown"
fi

# RAM in kB
if [ -f /proc/meminfo ]; then
  RAM_KB="$(awk '/^MemTotal:/ {print $2; exit}' /proc/meminfo 2>/dev/null || echo 0)"
  RAM_AVAILABLE_KB="$(awk '/^MemAvailable:/ {print $2; exit}' /proc/meminfo 2>/dev/null || true)"
fi
RAM_MB=$((RAM_KB / 1024))
MEMORY_USED_MB=""
[ -n "$RAM_AVAILABLE_KB" ] && MEMORY_USED_MB=$(((RAM_KB - RAM_AVAILABLE_KB) / 1024))

# Available overlay/root storage in kB
if df -k /overlay >/dev/null 2>&1; then
  FLASH_TOTAL_KB="$(df -k /overlay | awk 'NR==2 {print $2}')"
  FLASH_FREE_KB="$(df -k /overlay | awk 'NR==2 {print $4}')"
elif df -k / >/dev/null 2>&1; then
  FLASH_TOTAL_KB="$(df -k / | awk 'NR==2 {print $2}')"
  FLASH_FREE_KB="$(df -k / | awk 'NR==2 {print $4}')"
fi
STORAGE_TOTAL_MB=$((FLASH_TOTAL_KB / 1024))
STORAGE_USED_MB=$(((FLASH_TOTAL_KB - FLASH_FREE_KB) / 1024))

# Firewall implementation (fw4/nftables vs fw3/iptables)
if command -v fw4 >/dev/null 2>&1 || [ -f /etc/config/firewall ] && command -v nft >/dev/null 2>&1; then
  FIREWALL_TYPE="fw4"
elif command -v fw3 >/dev/null 2>&1 || command -v iptables >/dev/null 2>&1; then
  FIREWALL_TYPE="fw3"
fi

# Discover WAN / LAN / wireless interfaces via UCI (never hardcoded)
if command -v uci >/dev/null 2>&1; then
  WAN_IFACE="$(uci -q get network.wan.device || uci -q get network.wan.ifname || echo unknown)"
  LAN_IFACE="$(uci -q get network.lan.device || uci -q get network.lan.ifname || echo unknown)"
  WIFI_IFACES="$(uci -q show wireless 2>/dev/null | grep '=wifi-device' | cut -d. -f2 | cut -d= -f1 | tr '\n' ',' | sed 's/,$//' || true)"
  [ -r "/sys/class/net/$LAN_IFACE/address" ] && MANAGEMENT_MAC="$(cat "/sys/class/net/$LAN_IFACE/address")"
fi

if command -v ubus >/dev/null 2>&1; then
  WAN_JSON="$(ubus call network.interface.wan status 2>/dev/null || true)"
  case "$WAN_JSON" in
    *'"up": true'*) WAN_STATUS="up" ;;
    *'"up": false'*) WAN_STATUS="down" ;;
  esac
  WAN_DEVICE="$(printf '%s' "$WAN_JSON" | sed -n 's/.*"l3_device"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1)"
  [ -z "$WAN_DEVICE" ] && WAN_DEVICE="$WAN_IFACE"
fi
if [ "$WAN_DEVICE" != "unknown" ] && [ -r "/sys/class/net/$WAN_DEVICE/statistics/rx_bytes" ]; then
  WAN_RX_BYTES="$(cat "/sys/class/net/$WAN_DEVICE/statistics/rx_bytes")"
  WAN_TX_BYTES="$(cat "/sys/class/net/$WAN_DEVICE/statistics/tx_bytes")"
fi
if command -v ndsctl >/dev/null 2>&1; then
  CONNECTED_USERS="$(ndsctl status 2>/dev/null | awk -F': ' '/Current clients/{print $2; exit}')"
fi

# Detect installed captive portal services
if command -v opennds >/dev/null 2>&1; then
  CAPTIVE_PORTAL="opennds"
elif command -v nodogsplash >/dev/null 2>&1; then
  CAPTIVE_PORTAL="nodogsplash"
elif command -v chilli >/dev/null 2>&1; then
  CAPTIVE_PORTAL="coovachilli"
fi

# Resource profile recommendation
PROFILE="LITE"
if [ "$RAM_MB" -ge 256 ] && [ "$FLASH_FREE_KB" -ge 32768 ]; then
  PROFILE="ADVANCED"
elif [ "$RAM_MB" -ge 128 ] && [ "$FLASH_FREE_KB" -ge 8192 ]; then
  PROFILE="STANDARD"
fi

COMPATIBLE="true"
if [ "$FLASH_FREE_KB" -lt 1024 ] || [ "$RAM_MB" -lt 32 ]; then
  COMPATIBLE="false"
fi

cat <<EOF
{
  "manufacturer": "$(json_escape "$MANUFACTURER")",
  "model": "$(json_escape "$MODEL")",
  "hardware_revision": "$(json_escape "$HW_REV")",
  "device_id": "$(json_escape "$DEVICE_ID")",
  "serial_number": "$(json_escape "$SERIAL_NUMBER")",
  "management_mac": $(if [ -n "$MANAGEMENT_MAC" ]; then printf '"%s"' "$(json_escape "$MANAGEMENT_MAC")"; else printf 'null'; fi),
  "cpu_arch": "$(json_escape "$CPU_ARCH")",
  "cpu_model": "$(json_escape "$CPU_MODEL")",
  "ram_mb": ${RAM_MB},
  "memory_total_mb": ${RAM_MB},
  "memory_used_mb": $(if [ -n "$MEMORY_USED_MB" ]; then printf '%s' "$MEMORY_USED_MB"; else printf 'null'; fi),
  "flash_free_kb": ${FLASH_FREE_KB},
  "storage_total_mb": ${STORAGE_TOTAL_MB},
  "storage_used_mb": ${STORAGE_USED_MB},
  "cpu_percent": null,
  "uptime_seconds": ${UPTIME_SECONDS},
  "wan_status": "$(json_escape "$WAN_STATUS")",
  "wan_rx_bytes": $(if [ -n "$WAN_RX_BYTES" ]; then printf '%s' "$WAN_RX_BYTES"; else printf 'null'; fi),
  "wan_tx_bytes": $(if [ -n "$WAN_TX_BYTES" ]; then printf '%s' "$WAN_TX_BYTES"; else printf 'null'; fi),
  "connected_users": $(if [ -n "$CONNECTED_USERS" ]; then printf '%s' "$CONNECTED_USERS"; else printf 'null'; fi),
  "hotspot_sessions": $(if [ -n "$CONNECTED_USERS" ]; then printf '%s' "$CONNECTED_USERS"; else printf 'null'; fi),
  "pppoe_sessions": null,
  "openwrt_version": "$(json_escape "$OPENWRT_VER")",
  "openwrt_target": "$(json_escape "$OPENWRT_TARGET")",
  "openwrt_subtarget": "$(json_escape "$OPENWRT_SUBTARGET")",
  "kernel_version": "$(json_escape "$KERNEL_VER")",
  "firewall_type": "$(json_escape "$FIREWALL_TYPE")",
  "wan_interface": "$(json_escape "$WAN_IFACE")",
  "lan_interface": "$(json_escape "$LAN_IFACE")",
  "wifi_interfaces": "$(json_escape "$WIFI_IFACES")",
  "captive_portal": "$(json_escape "$CAPTIVE_PORTAL")",
  "recommended_profile": "${PROFILE}",
  "compatible": ${COMPATIBLE}
}
EOF
