@echo off
cd /d "%~dp0"
if not exist node_modules\next\package.json (
 call npm.cmd ci
 if errorlevel 1 goto kraj
)
call npm.cmd run dev
:kraj
pause
