@echo off
rem KYDON - Pixel-Pruefung ueber Weg A (R12.19d): Windows-Seite per Doppelklick.
rem Alle Argumente gehen an start-pixel-test.ps1 (z. B. -Port 4174, -Pull, -Remove, -DryRun).
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-pixel-test.ps1" %*
set KYDON_RC=%ERRORLEVEL%
if "%~1"=="" pause
exit /b %KYDON_RC%
