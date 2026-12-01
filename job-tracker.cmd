@echo off
rem Job Tracker on Windows: job-tracker [command]; without a command it shows a menu. See docs/self-hosting.md.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\windows\job-tracker.ps1" %*
