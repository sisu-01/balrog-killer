
@echo off
cd /d "%~dp0"

powershell -NoProfile -Command "Start-Process powershell -Verb RunAs -ArgumentList '-NoExit', '-Command', 'Set-Location -LiteralPath ''%CD%''; npm run start %*'"
