@echo off
rem Double-click to start the course with the Claude tutor. Close this window to stop it.
cd /d "%~dp0"
start "" http://localhost:8000
where python >nul 2>nul && (python tools\tutor_bridge.py) || (py tools\tutor_bridge.py)
pause
