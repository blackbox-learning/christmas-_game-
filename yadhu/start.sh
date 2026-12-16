#!/usr/bin/env sh
set -eu

cd "$(dirname "$0")"

PY="python3"
if [ -x ".venv/bin/python" ]; then
  PY=".venv/bin/python"
fi

PORT="${PORT:-8000}"
LAN_IP="$("$PY" -c "from server import detect_lan_ip; print(detect_lan_ip())" 2>/dev/null || echo "127.0.0.1")"

echo "=================================================="
echo "  GIFT CHASE - Local Wi-Fi Party Server"
echo "=================================================="
echo "  Open on THIS machine : http://localhost:${PORT}"
echo "  Share on SAME Wi-Fi  : http://${LAN_IP}:${PORT}"
echo "=================================================="

exec "$PY" -m uvicorn server:app --host 0.0.0.0 --port "$PORT"
