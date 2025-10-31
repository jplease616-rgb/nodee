#!/usr/bin/env bash
set -euo pipefail

# start.sh - start backend and frontend for development (Linux / macOS)
# Usage:
#   ./start.sh                # uses BUILD_SERVER_API_KEY from env if set
#   BUILD_SERVER_API_KEY=key ./start.sh
#   ./start.sh --key mykey

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

KEY=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --key)
      KEY="$2"
      shift 2
      ;;
    *)
      echo "Unknown arg: $1"
      exit 1
      ;;
  esac
done

if [[ -z "${KEY:-}" && -n "${BUILD_SERVER_API_KEY:-}" ]]; then
  KEY="$BUILD_SERVER_API_KEY"
fi

mkdir -p logs

echo "Starting backend (logs: logs/server.log) ..."
if [[ -n "$KEY" ]]; then
  echo "Using BUILD_SERVER_API_KEY (from arg or env)"
  (export BUILD_SERVER_API_KEY="$KEY"; nohup node server/index.cjs > logs/server.log 2>&1 &)
else
  (nohup node server/index.cjs > logs/server.log 2>&1 &)
fi
backend_pid=$!
echo "Backend started (pid: $backend_pid)"

echo "Starting frontend (Vite) (logs: logs/frontend.log) ..."
(nohup npm run dev > logs/frontend.log 2>&1 &)
frontend_pid=$!
echo "Frontend started (pid: $frontend_pid)"

echo "Waiting a few seconds for servers to initialize..."
sleep 3

# Try to open browser
URL="http://localhost:3000"
if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$URL" >/dev/null 2>&1 || true
elif command -v gnome-open >/dev/null 2>&1; then
  gnome-open "$URL" >/dev/null 2>&1 || true
elif command -v open >/dev/null 2>&1; then
  open "$URL" >/dev/null 2>&1 || true
else
  echo "Open your browser at $URL"
fi

echo "Server PIDs: backend=$backend_pid frontend=$frontend_pid"
echo "Tailing logs (press Ctrl-C to detach)..."
tail -n +1 -F logs/server.log logs/frontend.log
