@echo off
cd /d "%~dp0"
call npm run review:shirts
if errorlevel 1 pause
