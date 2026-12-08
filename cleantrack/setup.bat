@echo off
setlocal
cd /d "%~dp0"
python -m pip install -r backend\requirements.txt
cd frontend
call npm install
cd ..
cd backend
python seed.py
cd ..
echo CleanTrack setup complete.
