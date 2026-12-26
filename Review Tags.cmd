@echo off
cd /d "%~dp0"
call npm run review:tags
if errorlevel 1 pause
