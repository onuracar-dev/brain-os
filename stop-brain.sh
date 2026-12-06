#!/usr/bin/env bash
PID=$(lsof -ti :4173 -sTCP:LISTEN 2>/dev/null || true)
if [ -n "$PID" ]; then kill "$PID" && echo "[Brain OS] Stopped PID $PID"; else echo "[Brain OS] Not running on port 4173"; fi
