@echo off
rem Windows: double-click to start the website. Keep the window open while you use it.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\portable\launch.ps1" %*
if errorlevel 1 pause
