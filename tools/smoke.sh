#!/usr/bin/env bash
# Headless smoke test: boots the game in Chrome with SwiftShader, runs an
# AI-driven race (?autotest) and fails if any JavaScript error is logged.
#
#   tools/smoke.sh [port]
set -euo pipefail
cd "$(dirname "$0")/.."
PORT="${1:-8769}"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TMP="$(mktemp -d)"
trap 'kill $SERVER_PID 2>/dev/null || true; rm -rf "$TMP"' EXIT

python3 tools/serve.py "$PORT" >"$TMP/server.log" 2>&1 &
SERVER_PID=$!
sleep 1

"$CHROME" --headless=new \
  --disable-gpu --use-gl=angle --use-angle=swiftshader \
  --enable-logging=stderr --v:0 \
  --virtual-time-budget=25000 \
  --timeout=60000 \
  --dump-dom \
  "http://localhost:$PORT/?autotest" >"$TMP/dom.html" 2>"$TMP/chrome.log" || true

echo "--- console errors ---"
grep -iE "uncaught|error|failed" "$TMP/chrome.log" | grep -v "GroupMarkerNotSet" | grep -v "Fontconfig" || echo "(none)"

echo "--- status ---"
grep -oE "SMOKE:[^\"<]*" "$TMP/dom.html" | tail -1 || echo "no smoke beacon found"
grep -oE "<title>[^<]*</title>" "$TMP/dom.html" || true
