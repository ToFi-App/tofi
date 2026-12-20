#!/usr/bin/env bash
# Starts the ToFi frontend on Expo web, in the background, with placeholder env so it boots without
# Supabase or the backend, then waits until ROUTE answers 200.
#
#   start-web.sh [route] [port]      e.g. start-web.sh /dev-preview 8081
#
# Metro runs with CI=1: no file watching. After editing any file, stop and start it again, or the
# screenshots show the old code.
set -euo pipefail
ROUTE="${1:-/dev-preview}"
PORT="${2:-8081}"
FRONTEND="$(git rev-parse --show-toplevel)/frontend"
LOG="${PREVIEW_LOG:-${TMPDIR:-/tmp}/tofi-expo-web.log}"

cd "$FRONTEND"
if [ ! -d node_modules ]; then
  echo "Installing frontend dependencies (npm ci)…"
  npm ci --no-audit --no-fund >/dev/null
fi

# Stop a server this script started earlier, so the new one serves the current code.
pkill -f "expo start --web --port $PORT" 2>/dev/null && sleep 2 || true

EXPO_PUBLIC_SUPABASE_URL=http://localhost:54321 \
EXPO_PUBLIC_SUPABASE_ANON_KEY=placeholder \
EXPO_PUBLIC_API_URL=http://localhost:3000 \
CI=1 nohup npx expo start --web --port "$PORT" >"$LOG" 2>&1 &

# The first request makes Metro bundle the whole app, which takes a minute or two.
for _ in $(seq 1 80); do
  if [ "$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:$PORT$ROUTE" || true)" = 200 ]; then
    echo "Ready: http://localhost:$PORT$ROUTE (log: $LOG)"
    exit 0
  fi
  sleep 3
done
echo "Expo web did not answer on $ROUTE. Last log lines:" >&2
tail -30 "$LOG" >&2
exit 1
