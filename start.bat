@echo off
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js 20 or newer from https://nodejs.org/
  pause
  exit /b 1
)
if not exist node_modules\ws\package.json (
  call npm install --omit=dev --no-audit --no-fund
  if errorlevel 1 exit /b 1
)
node server.mjs --open
if errorlevel 1 pause
