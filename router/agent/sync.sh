#!/bin/sh
# LipaRouter OS outbound heartbeat, pairing and event synchronization.
set -eu

umask 077
CONFIG_FILE="/etc/liparouter/config"
DEVICE_ID_FILE="/etc/liparouter/device-id"
DETECT_FILE="/tmp/liparouter-detect.json"
QUEUE_FILE="/etc/liparouter/queue.jsonl"
PENDING_QUEUE_FILE="/etc/liparouter/queue.pending"
TMP_RESP="/tmp/liparouter-sync-response.json"
TMP_QUEUE="/tmp/liparouter-queue.tmp"
CLOUD_URL="${LIPAROUTER_CLOUD_URL:-https://liparouteros.ispflow.co.ke}"

mkdir -p /etc/liparouter /tmp/liparouter
chmod 700 /etc/liparouter
if [ -f "$CONFIG_FILE" ]; then
  . "$CONFIG_FILE"
fi
CLOUD_URL="${LIPAROUTER_CLOUD_URL:-${LIPAROUTER_CLOUD_URL_CONFIG:-$CLOUD_URL}}"
ROUTER_UID="${LIPAROUTER_ROUTER_UID:-}"
ROUTER_TOKEN="${LIPAROUTER_ROUTER_TOKEN:-}"
PAIRING_CODE="${LIPAROUTER_PAIRING_CODE:-}"
[ -z "$PAIRING_CODE" ] && [ -r /etc/liparouter/pairing-code ] && PAIRING_CODE="$(cat /etc/liparouter/pairing-code)"

case "$CLOUD_URL" in
  https://*) ;;
  *) echo "Cloud URL must use HTTPS." >&2; exit 1 ;;
esac

if ! mkdir /tmp/liparouter-sync.lock 2>/dev/null; then
  echo "Synchronization already running." >&2
  exit 0
fi
trap 'rmdir /tmp/liparouter-sync.lock 2>/dev/null || true' EXIT HUP INT TERM

json_value() {
  jsonfilter -i "$DETECT_FILE" -e "@.$1" 2>/dev/null | head -n 1 || true
}

json_escape() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g' | tr -d '\r\n'
}

number_or_null() {
  value="$1"
  case "$value" in
    ''|null|*[!0-9.]*) printf 'null' ;;
    *) printf '%s' "$value" ;;
  esac
}

if [ ! -s "$DEVICE_ID_FILE" ]; then
  echo "Persistent device identity is missing. Run the agent installer first." >&2
  exit 1
fi
DEVICE_ID="$(cat "$DEVICE_ID_FILE")"
if ! printf '%s' "$DEVICE_ID" | grep -Eq '^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$'; then
  echo "Persistent device identity is invalid." >&2
  exit 1
fi

sh /usr/libexec/liparouter/detect.sh > "$DETECT_FILE"
MANUFACTURER="$(json_value manufacturer)"
MODEL="$(json_value model)"
HW_REV="$(json_value hardware_revision)"
SERIAL_NUMBER="$(json_value serial_number)"
MANAGEMENT_MAC="$(json_value management_mac)"
CPU_ARCH="$(json_value cpu_arch)"
RAM_MB="$(json_value ram_mb)"
FLASH_FREE_KB="$(json_value flash_free_kb)"
OPENWRT_VERSION="$(json_value openwrt_version)"
OPENWRT_TARGET="$(json_value openwrt_target)"
OPENWRT_SUBTARGET="$(json_value openwrt_subtarget)"
KERNEL_VERSION="$(json_value kernel_version)"
WAN_STATUS="$(json_value wan_status)"
CONNECTED_USERS="$(json_value connected_users)"
CPU_PERCENT="$(json_value cpu_percent)"
MEMORY_TOTAL_MB="$(json_value memory_total_mb)"
MEMORY_USED_MB="$(json_value memory_used_mb)"
STORAGE_TOTAL_MB="$(json_value storage_total_mb)"
STORAGE_USED_MB="$(json_value storage_used_mb)"
UPTIME_SECONDS="$(json_value uptime_seconds)"
WAN_RX_BYTES="$(json_value wan_rx_bytes)"
WAN_TX_BYTES="$(json_value wan_tx_bytes)"
HOTSPOT_SESSIONS="$(json_value hotspot_sessions)"
PPPOE_SESSIONS="$(json_value pppoe_sessions)"
AGENT_VERSION="$(cat /etc/liparouter/version 2>/dev/null || echo unknown)"
AGENT_BUILD_ID="$(cat /etc/liparouter/build-id 2>/dev/null || echo unknown)"
FIRMWARE_BUILD_ID="$(cat /etc/liparouter/firmware-build-id 2>/dev/null || echo unknown)"
FIRMWARE_VERSION="$OPENWRT_VERSION"

if [ -z "$ROUTER_UID" ] || [ -z "$ROUTER_TOKEN" ]; then
  if ! printf '%s' "$PAIRING_CODE" | grep -Eiq '^[abcdefghjkmnpqrstuvwxyz23456789]{26}$'; then
    echo "Router is not paired. Provide a valid one-time pairing code." >&2
    exit 1
  fi
  PAIR_JSON="$(printf \
    '{"pairing_code":"%s","device_id":"%s","manufacturer":"%s","model":"%s","hardware_revision":"%s","serial_number":%s,"management_mac":%s,"cpu_arch":"%s","openwrt_target":"%s","openwrt_subtarget":"%s","ram_mb":%s,"flash_free_kb":%s,"openwrt_version":"%s","kernel_version":"%s","firmware_version":"%s","firmware_build_id":"%s","agent_version":"%s","agent_build_id":"%s"}' \
    "$(json_escape "$PAIRING_CODE")" "$DEVICE_ID" \
    "$(json_escape "${MANUFACTURER:-unknown}")" "$(json_escape "${MODEL:-unknown}")" \
    "$(json_escape "${HW_REV:-unknown}")" \
    "$(if [ -n "$SERIAL_NUMBER" ] && [ "$SERIAL_NUMBER" != null ]; then printf '"%s"' "$(json_escape "$SERIAL_NUMBER")"; else printf 'null'; fi)" \
    "$(if [ -n "$MANAGEMENT_MAC" ] && [ "$MANAGEMENT_MAC" != null ]; then printf '"%s"' "$(json_escape "$MANAGEMENT_MAC")"; else printf 'null'; fi)" \
    "$(json_escape "${CPU_ARCH:-unknown}")" "$(json_escape "${OPENWRT_TARGET:-unknown}")" \
    "$(json_escape "${OPENWRT_SUBTARGET:-unknown}")" "$(number_or_null "$RAM_MB")" \
    "$(number_or_null "$FLASH_FREE_KB")" "$(json_escape "${OPENWRT_VERSION:-unknown}")" \
    "$(json_escape "${KERNEL_VERSION:-unknown}")" "$(json_escape "$FIRMWARE_VERSION")" \
    "$(json_escape "$FIRMWARE_BUILD_ID")" "$(json_escape "$AGENT_VERSION")" \
    "$(json_escape "$AGENT_BUILD_ID")")"

  if ! uclient-fetch -q -O "$TMP_RESP" \
    --header="Content-Type: application/json" \
    --post-data="$PAIR_JSON" \
    "${CLOUD_URL}/api/router/pair"; then
    echo "Pairing request failed. Check the code, internet connection and router clock." >&2
    exit 1
  fi
  ROUTER_UID="$(jsonfilter -i "$TMP_RESP" -e '@.router_uid' 2>/dev/null || true)"
  ROUTER_TOKEN="$(jsonfilter -i "$TMP_RESP" -e '@.router_secret' 2>/dev/null || true)"
  if [ -z "$ROUTER_UID" ] || [ -z "$ROUTER_TOKEN" ]; then
    echo "Cloud response did not contain router credentials; pairing was not saved." >&2
    exit 1
  fi
  umask 077
  {
    printf 'LIPAROUTER_CLOUD_URL_CONFIG="%s"\n' "$CLOUD_URL"
    printf 'LIPAROUTER_ROUTER_UID="%s"\n' "$ROUTER_UID"
    printf 'LIPAROUTER_ROUTER_TOKEN="%s"\n' "$ROUTER_TOKEN"
  } > "$CONFIG_FILE"
  chmod 600 "$CONFIG_FILE"
  rm -f /etc/liparouter/pairing-code
  echo "Router paired successfully; credentials stored with root-only permissions."
fi

EVENT_COUNT=0
EVENTS='[]'
if [ ! -s "$PENDING_QUEUE_FILE" ] && [ -s "$QUEUE_FILE" ]; then
  mv "$QUEUE_FILE" "$PENDING_QUEUE_FILE"
fi
if [ ! -e "$QUEUE_FILE" ]; then
  : > "$QUEUE_FILE"
fi
chmod 600 "$QUEUE_FILE"
if [ -s "$PENDING_QUEUE_FILE" ]; then
  head -n 200 "$PENDING_QUEUE_FILE" > "$TMP_QUEUE"
  EVENT_COUNT="$(wc -l < "$TMP_QUEUE" | tr -d ' ')"
  EVENTS="$(awk 'BEGIN { printf "["; first=1 } NF { if (!first) printf ","; printf "%s", $0; first=0 } END { printf "]" }' "$TMP_QUEUE")"
fi

HARDWARE_JSON="$(cat "$DETECT_FILE")"
PAYLOAD="$(printf \
  '{"router_uid":"%s","device_id":"%s","firmware_version":"%s","firmware_build_id":"%s","agent_version":"%s","agent_build_id":"%s","wan_status":"%s","connected_users":%s,"hardware":%s,"telemetry":{"cpu_percent":%s,"memory_total_mb":%s,"memory_used_mb":%s,"storage_total_mb":%s,"storage_used_mb":%s,"uptime_seconds":%s,"wan_rx_bytes":%s,"wan_tx_bytes":%s,"hotspot_sessions":%s,"pppoe_sessions":%s},"events":%s}' \
  "$ROUTER_UID" "$DEVICE_ID" "$(json_escape "$FIRMWARE_VERSION")" \
  "$(json_escape "$FIRMWARE_BUILD_ID")" "$(json_escape "$AGENT_VERSION")" \
  "$(json_escape "$AGENT_BUILD_ID")" "$(json_escape "${WAN_STATUS:-unknown}")" \
  "$(number_or_null "$CONNECTED_USERS")" "$HARDWARE_JSON" \
  "$(number_or_null "$CPU_PERCENT")" "$(number_or_null "$MEMORY_TOTAL_MB")" \
  "$(number_or_null "$MEMORY_USED_MB")" "$(number_or_null "$STORAGE_TOTAL_MB")" \
  "$(number_or_null "$STORAGE_USED_MB")" "$(number_or_null "$UPTIME_SECONDS")" \
  "$(number_or_null "$WAN_RX_BYTES")" "$(number_or_null "$WAN_TX_BYTES")" \
  "$(number_or_null "$HOTSPOT_SESSIONS")" "$(number_or_null "$PPPOE_SESSIONS")" "$EVENTS")"

if ! uclient-fetch -q -O "$TMP_RESP" \
  --header="Authorization: Bearer $ROUTER_TOKEN" \
  --header="Content-Type: application/json" \
  --post-data="$PAYLOAD" \
  "${CLOUD_URL}/api/router/sync"; then
  echo "Synchronization failed; queued events are retained for retry." >&2
  exit 1
fi

SYNC_OK="$(jsonfilter -i "$TMP_RESP" -e '@.ok' 2>/dev/null || true)"
if [ "$SYNC_OK" != "true" ]; then
  echo "Cloud rejected synchronization; queued events are retained for retry." >&2
  exit 1
fi

VOUCHERS="$(jsonfilter -i "$TMP_RESP" -e '@.voucher_cache' 2>/dev/null || true)"
if [ -z "$VOUCHERS" ] || [ "$VOUCHERS" = "null" ]; then
  echo "Cloud response did not contain a valid voucher cache; queued events are retained." >&2
  exit 1
fi
printf '{"vouchers":%s,"sessions":{}}\n' "$VOUCHERS" > /etc/liparouter/cache.json.tmp
if ! jsonfilter -i /etc/liparouter/cache.json.tmp -e '@.vouchers' >/dev/null 2>&1; then
  rm -f /etc/liparouter/cache.json.tmp
  echo "Cloud voucher cache was not valid JSON; local cache was left unchanged." >&2
  exit 1
fi
mv /etc/liparouter/cache.json.tmp /etc/liparouter/cache.json

if [ "$EVENT_COUNT" -gt 0 ]; then
  tail -n "+$((EVENT_COUNT + 1))" "$PENDING_QUEUE_FILE" > "$TMP_QUEUE" || true
  if [ -s "$TMP_QUEUE" ]; then
    mv "$TMP_QUEUE" "$PENDING_QUEUE_FILE"
    chmod 600 "$PENDING_QUEUE_FILE"
  else
    rm -f "$PENDING_QUEUE_FILE"
  fi
fi
rm -f "$TMP_RESP" "$TMP_QUEUE"
exit 0
