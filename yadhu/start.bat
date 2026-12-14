@echo off
setlocal
cd /d "%~dp0"

set "PY=python"
if exist ".venv\Scripts\python.exe" set "PY=.venv\Scripts\python.exe"

set "PORT=8000"
for /f "delims=" %%i in ('"%PY%" -c "from server import detect_lan_ip; print(detect_lan_ip())" 2^>nul') do set "LAN_IP=%%i"
if "%LAN_IP%"=="" set "LAN_IP=127.0.0.1"

echo ==================================================
echo   GIFT CHASE - Local Wi-Fi Party Server
echo ==================================================
echo   Open on THIS laptop : http://localhost:%PORT%
echo   Share on SAME Wi-Fi : http://%LAN_IP%:%PORT%
echo.
echo   If friends cannot connect: allow inbound TCP %PORT%
echo   in Windows Defender Firewall (or run as Admin once).
echo ==================================================
echo.

"%PY%" -m uvicorn server:app --host 0.0.0.0 --port %PORT%
pause
