@echo off
setlocal
title Brain OS - 3D Cortex Launcher
cd /d "%~dp0"
set "URL=http://127.0.0.1:4173"
set "VIEWER_DIR=%~dp0viewer"

if not exist "%VIEWER_DIR%\node_modules\three" (
    echo [Brain OS] Installing viewer packages (three, marked)...
    pushd "%VIEWER_DIR%"
    call npm install --no-audit --no-fund
    popd
)

powershell -NoProfile -Command "$c = Get-NetTCPConnection -LocalPort 4173 -State Listen -ErrorAction SilentlyContinue; if ($c) { exit 0 } else { exit 1 }" >nul 2>&1
if %errorlevel% equ 0 (
    start "" "%URL%"
    exit /b 0
)

powershell -NoProfile -Command "Start-Process -FilePath 'node' -ArgumentList 'server.mjs' -WorkingDirectory '%VIEWER_DIR%' -WindowStyle Hidden"

powershell -NoProfile -Command "for ($i=0; $i -lt 25; $i++) { try { $t = New-Object Net.Sockets.TcpClient('127.0.0.1', 4173); $t.Close(); exit 0 } catch { Start-Sleep -Milliseconds 200 } }; exit 1"
if %errorlevel% equ 0 (
    start "" "%URL%"
    exit /b 0
)

echo [Brain OS] Could not start server. Ensure Node.js 18+ is installed.
pause
exit /b 1
