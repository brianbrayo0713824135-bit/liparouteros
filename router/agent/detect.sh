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
CPU_ARCH="$(uname -m 2>/dev/null || echo unknown)"
CPU_MODEL="unknown"
OPENWRT_VER="unknown"
OPENWRT_TARGET="unknown"
KERNEL_VER="$(uname -r 2>/dev/null || echo unknown)"
RAM_KB=0
FLASH_FREE_KB=0
FIREWALL_TYPE="unknown"
CAPTIVE_PORTAL="none"
WAN_IFACE="unknown"
LAN_IFACE="unknown"
WIFI_IFACES=""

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
fi

# Fallback to /etc/os-release
if [ "$OPENWRT_VER" = "unknown" ] && [ -f /etc/os-release ]; then
  . /etc/os-release
  OPENWRT_VER="${VERSION_ID:-unknown}"
  [ -n "${OPENWRT_ARCH:-}" ] && CPU_ARCH="$OPENWRT_ARCH"
fi

# Manufacturer from model string when available
if [ "$MODEL" != "unknown" ]; then
  MANUFACTURER="$(printf '%s' "$MODEL" | awk '{print $1}')"
fi

# Hardware revision if exposed
if [ -f /tmp/sysinfo/board_name ]; then
  HW_REV="$(cat /tmp/sysinfo/board_name 2>/dev/null || echo unknown)"
fi

# CPU model
if [ -f /proc/cpuinfo ]; then
  CPU_MODEL="$(grep -m1 -E '^(model name|system type|Processor|Hardware)' /proc/cpuinfo 2>/dev/null | cut -d: -f2- | sed 's/^[[:space:]]*//' || true)"
  [ -z "$CPU_MODEL" ] && CPU_MODEL="unknown"
fi

# RAM in kB
if [ -f /proc/meminfo ]; then
  RAM_KB="$(awk '/^MemTotal:/ {print $2; exit}' /proc/meminfo 2>/dev/null || echo 0)"
fi
RAM_MB=$((RAM_KB / 1024))

# Available overlay/root storage in kB
if df -k /overlay >/dev/null 2>&1; then
  FLASH_FREE_KB="$(df -k /overlay | awk 'NR==2 {print $4}')"
elif df -k / >/dev/null 2>&1; then
  FLASH_FREE_KB="$(df -k / | awk 'NR==2 {print $4}')"
fi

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
  "cpu_arch": "$(json_escape "$CPU_ARCH")",
  "cpu_model": "$(json_escape "$CPU_MODEL")",
  "ram_mb": ${RAM_MB},
  "flash_free_kb": ${FLASH_FREE_KB},
  "openwrt_version": "$(json_escape "$OPENWRT_VER")",
  "openwrt_target": "$(json_escape "$OPENWRT_TARGET")",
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
