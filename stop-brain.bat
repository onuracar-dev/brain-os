@echo off
setlocal
title Brain OS - Stop Server
powershell -NoProfile -Command "$killed = 0; $conns = Get-NetTCPConnection -LocalPort 4173 -State Listen -ErrorAction SilentlyContinue; foreach ($c in $conns) { Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue; $killed++ }; if ($killed -gt 0) { Write-Host '[Brain OS] Server stopped (port 4173).' } else { Write-Host '[Brain OS] No running server on port 4173.' }"
timeout /t 2 /nobreak >nul
exit /b 0
