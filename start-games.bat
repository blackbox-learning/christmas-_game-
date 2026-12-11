@echo off
title Christmas Games
cd /d "%~dp0"
echo.
echo  Starting the Christmas games. The first time can take a few minutes.
echo  Each game runs in its own window. Keep those windows open while playing.
echo.

rem ---- Christmas Grand Prix (amrithesh), port 3000
where node >nul 2>nul
if errorlevel 1 (
  echo  Christmas Grand Prix needs Node.js. Install the LTS version from https://nodejs.org
) else (
  start "Christmas Grand Prix" /min /d "%~dp0amrithesh" cmd /k "(if not exist node_modules call npm install --omit=dev) & node server/server.js"
)

rem ---- Gift Chase (yadhu), port 8000
python -c "" >nul 2>nul
if errorlevel 1 (
  echo  Gift Chase needs Python. Install it from https://www.python.org and tick "Add python.exe to PATH"
) else (
  start "Gift Chase" /min /d "%~dp0yadhu" cmd /k "(if not exist .venv\ready (python -m venv .venv && .venv\Scripts\python -m pip install -r requirements.txt && echo ok>.venv\ready)) & .venv\Scripts\python -m uvicorn main:app --host 0.0.0.0 --port 8000"
)

start "" "%~dp0index.html"
echo  Done. If a game's window on the page is dark, wait a moment for it to light up.
echo.
pause
