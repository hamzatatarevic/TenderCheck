@echo off
cd /d "%~dp0"
set "TC_DIST=.next-linked"
start "" /b node demo/resume.mjs >> import.log 2>&1
curl.exe -fsSL --max-time 3 http://127.0.0.1:3214/api/health >nul 2>nul
if not errorlevel 1 (
 start "" "http://127.0.0.1:3214/"
 exit /b
)
if not exist node_modules\next\package.json (
 call npm.cmd ci
 if errorlevel 1 goto kraj
)
if not exist .next-linked\BUILD_ID (
 call npm.cmd run build
 if errorlevel 1 goto kraj
)
echo TenderCheck - http://127.0.0.1:3214/ - ostavi ovaj prozor otvoren
node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3214
:kraj
pause
