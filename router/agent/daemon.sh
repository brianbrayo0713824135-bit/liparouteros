#!/bin/sh

SYNC="/usr/libexec/liparouter/sync.sh"
DELAY=30

while true; do
  if "$SYNC"; then
    DELAY=30
    sleep "$DELAY"
  else
    sleep "$DELAY"
    DELAY=$((DELAY * 2))
    [ "$DELAY" -le 300 ] || DELAY=300
  fi
done
