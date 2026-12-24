#!/bin/sh
# LipaRouter OS — Outbound HTTPS Synchronization Module (OpenWrt)
# Uses uclient-fetch (built into OpenWrt) to avoid heavy curl/python dependencies.

CLOUD_URL="${LIPAROUTER_CLOUD_URL:-https://your-domain.vercel.app}"
ROUTER_UID="${LIPAROUTER_ROUTER_UID:-}"
ROUTER_TOKEN="${LIPAROUTER_ROUTER_TOKEN:-}"
CACHE_FILE="/etc/liparouter/cache.json"
QUEUE_FILE="/tmp/liparouter/queue.jsonl"
TMP_RESP="/tmp/liparouter/sync_resp.json"

[ -n "$ROUTER_UID" ] && [ -n "$ROUTER_TOKEN" ] || {
  echo "Missing LIPAROUTER_ROUTER_UID or LIPAROUTER_ROUTER_TOKEN" >&2
  exit 1
}

mkdir -p /etc/liparouter /tmp/liparouter

CONNECTED=0
if command -v ndsctl >/dev/null 2>&1; then
  CONNECTED=$(ndsctl status 2>/dev/null | awk -F': ' '/Current clients/{print $2; exit}')
  [ -z "$CONNECTED" ] && CONNECTED=0
fi

PAYLOAD="{\"router_uid\":\"$ROUTER_UID\",\"wan_status\":\"up\",\"connected_users\":$CONNECTED,\"events\":[]}"

if uclient-fetch -q -O "$TMP_RESP" \
  --header="Authorization: Bearer $ROUTER_TOKEN" \
  --header="Content-Type: application/json" \
  --post-data="$PAYLOAD" \
  "${CLOUD_URL}/api/router/sync"; then
  mv "$TMP_RESP" "$CACHE_FILE.tmp" && mv "$CACHE_FILE.tmp" "$CACHE_FILE"
  : > "$QUEUE_FILE"
  exit 0
else
  echo "Sync failed; continuing in offline mode" >&2
  exit 1
fi
