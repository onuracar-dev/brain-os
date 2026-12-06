#!/usr/bin/env bash
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
if [ ! -d "$DIR/viewer/node_modules/three" ]; then
  (cd "$DIR/viewer" && npm install --no-audit --no-fund)
fi
if ! lsof -i :4173 -sTCP:LISTEN >/dev/null 2>&1; then
  nohup node "$DIR/viewer/server.mjs" >/tmp/brain-os-viewer.log 2>&1 &
  sleep 1
fi
URL="http://127.0.0.1:4173"
if command -v open >/dev/null 2>&1; then open "$URL"; elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$URL"; else echo "Open $URL"; fi
