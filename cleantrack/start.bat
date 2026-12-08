@echo off
setlocal
cd /d "%~dp0"
start "CleanTrack Backend" cmd /k "cd /d "%~dp0backend" && python run.py"
start "CleanTrack Frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev"
start "" "http://localhost:5173"
