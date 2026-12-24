#!/usr/bin/env bash
# 用法: scripts/screenshot.sh "路径?query" 输出.png [等待毫秒]
# 先 npm run build，再用 vite preview 起服务后 headless chrome 截图
set -euo pipefail
cd "$(dirname "$0")/.."
URL_PATH="${1:-/}"
OUT="${2:-screenshots/shot.png}"
WAIT="${3:-2500}"
CHROME="${CHROME:-$HOME/.cache/ms-playwright/chromium-1260/chrome-linux64/chrome}"
PORT=4173
npx vite preview --port $PORT --strictPort >/tmp/vite-preview.log 2>&1 &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null || true' EXIT
for i in $(seq 1 40); do curl -sf "http://localhost:$PORT/" >/dev/null && break; sleep 0.25; done
"$CHROME" --headless=new --disable-gpu --no-sandbox --hide-scrollbars \
  --window-size=1020,860 --virtual-time-budget=$WAIT \
  --screenshot="$OUT" "http://localhost:$PORT$URL_PATH" >/dev/null 2>&1
echo "saved $OUT"
