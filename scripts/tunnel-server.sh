#!/usr/bin/env bash
# Runs a GnuHL server on this computer and makes it public through a Cloudflare quick tunnel,
# so it shows in the in-game server list. No domain, certificate or port forwarding needed.
# Needs cloudflared (https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/).
# The address changes every time. Ctrl+C stops both the server and the tunnel.
#
#   scripts/tunnel-server.sh                      # port 3100, name "GnuHL test server"
#   PORT=3200 NAME="Friday hockey" scripts/tunnel-server.sh
set -euo pipefail
PORT=${PORT:-3100}
NAME=${NAME:-GnuHL test server}
MOTD=${MOTD:-}
DIR=$(cd "$(dirname "$0")/.." && pwd)
TMP=$(mktemp -d)
trap 'kill $(jobs -p) 2>/dev/null || true; rm -rf "$TMP"' EXIT

cloudflared tunnel --no-autoupdate --url "http://localhost:$PORT" >"$TMP/tunnel.log" 2>&1 &
URL=''
for _ in $(seq 60); do
  URL=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "$TMP/tunnel.log" | head -1 || true)
  [ -n "$URL" ] && break
  sleep 1
done
if [ -z "$URL" ]; then echo 'The tunnel did not start:'; cat "$TMP/tunnel.log"; exit 1; fi

# Behind the tunnel every player arrives from localhost, so the real address comes from X-Forwarded-For
NAME="$NAME" MOTD="$MOTD" PUBLIC="wss://${URL#https://}" node -e '
  const e = process.env;
  process.stdout.write(JSON.stringify({ name: e.NAME, motd: e.MOTD, publicUrl: e.PUBLIC, trustProxy: true }));
' >"$TMP/config.json"

echo "Public address: $URL  (shown in MULTIPLAYER within a minute)"
GNUHL_CONFIG="$TMP/config.json" PORT="$PORT" node "$DIR/server.js"
